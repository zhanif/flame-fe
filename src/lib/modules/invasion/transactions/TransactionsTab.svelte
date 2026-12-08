<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Input from '$lib/components/Input.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import ScrollPanel from '$lib/components/ScrollPanel.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import TransactionsTableSkeleton from '$lib/modules/invasion/transactions/TransactionsTableSkeleton.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionTransaction, InvasionTransactionType } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { label, td, th } from '$lib/ui';
  import { titleCase } from '$lib/utils/string';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { Eye, RefreshCw, Search, SlidersHorizontal, X } from '@lucide/svelte';
  import { untrack } from 'svelte';

  // The coin and item history of the invasion. Each row is one movement: a purchase, a sale, a reward,
  // a refund or an item a moderator granted. It is read-only, and the search matches the item snapshot or
  // the player's stored name, so a page stays findable after an item is renamed or removed.
  let { guildId }: { guildId: string } = $props();

  const TYPE_LABELS: Record<InvasionTransactionType, string> = {
    purchase: 'Purchase',
    sale: 'Sale',
    reward: 'Reward',
    refund: 'Refund',
    mod_grant: 'Mod grant',
    mod_revoke: 'Mod revoke',
    grant: 'Grant',
    upgrade: 'Upgrade',
    claim: 'Claim',
    trade: 'Trade',
  };
  const TYPE_TONES: Record<InvasionTransactionType, 'success' | 'warning' | 'neutral' | 'brand' | 'info' | 'accent'> = {
    purchase: 'info',
    sale: 'success',
    reward: 'accent',
    refund: 'warning',
    mod_grant: 'brand',
    mod_revoke: 'warning',
    grant: 'neutral',
    upgrade: 'info',
    claim: 'accent',
    trade: 'info',
  };
  // A type this dashboard does not know yet still reads on the table instead of leaving the column empty:
  // the raw value is shown in title case and takes the neutral tone until it gets a label of its own.
  function typeLabel(type: string): string {
    return TYPE_LABELS[type as InvasionTransactionType] ?? type.replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase());
  }
  function typeTone(type: string) {
    return TYPE_TONES[type as InvasionTransactionType] ?? 'neutral';
  }
  const TYPE_OPTIONS = (Object.keys(TYPE_LABELS) as InvasionTransactionType[]).map(value => ({
    value,
    label: TYPE_LABELS[value],
  }));

  const pageParam = urlNumber('page', 1);
  const limitParam = urlNumber('limit', 10);
  const qFilter = urlParam('q');
  const typeFilter = urlParam('ttype');

  const page = $derived(pageParam.value);
  const limit = $derived(limitParam.value);
  const search = $derived(qFilter.value.trim());
  const filtering = $derived(Boolean(qFilter.value || typeFilter.value));

  let transactions = $state<InvasionTransaction[]>([]);
  let total = $state(0);
  let loaded = $state(false);
  let loading = $state(false);
  // The counter drops any page answer the address has already left.
  let request = 0;

  let searchText = $state(qFilter.value);
  let committing: ReturnType<typeof setTimeout>;
  function commitSearch() {
    clearTimeout(committing);
    committing = setTimeout(() => {
      const next = searchText.trim();
      if (qFilter.value === next) return;
      router.setQuery({ q: next || null, page: null });
    }, 300);
  }

  // The address is the source of truth: when it changes (a link, Back), the draft follows.
  $effect(() => {
    searchText = qFilter.value;
  });

  async function load() {
    const current = ++request;
    loading = true;
    try {
      const result = await api.invasion.transactions(guildId, {
        page,
        limit,
        search: search || undefined,
        type: (typeFilter.value || undefined) as InvasionTransactionType | undefined,
      });
      if (current !== request) return;
      transactions = result.transactions;
      total = result.pagination.total;
      loaded = true;
    } catch (e: any) {
      if (current !== request) return;
      toast('error', e.message);
    } finally {
      if (current === request) loading = false;
    }
  }

  $effect(() => {
    void [guildId, page, limit, search, typeFilter.value];
    untrack(() => void load());
  });

  function clearFilters() {
    searchText = '';
    router.setQuery({ q: null, ttype: null, page: null });
  }

  const when = (ts: string) =>
    new Date(ts).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

  const signedCoins = (amount: number) => {
    if (amount === 0) return '—';
    const text = Math.abs(amount).toLocaleString('en-US');
    return amount > 0 ? `+${text}` : `−${text}`;
  };

  // What a row's detail reads like in the detail view: the reason a moderator typed when they moved the coins
  // or the item by hand, otherwise the movement's own explanation (a transaction otherwise keeps what moved
  // and when, the phrasing belongs to the type).
  const TYPE_HINTS: Record<string, string> = {
    purchase: 'Bought from the shop.',
    sale: 'Sold back to the shop.',
    reward: 'Won from a round.',
    refund: 'Returned by the shop.',
    mod_grant: 'Given by a moderator from the dashboard.',
    mod_revoke: 'Taken back by a moderator from the dashboard.',
    grant: 'Granted by an admin.',
    upgrade: 'An item was improved to a higher level.',
    claim: 'An evolved item was bought and consumed its predecessor.',
    trade: 'Moved between two trading members.',
  };
  const typeHint = (transaction: InvasionTransaction) =>
    transaction.reason?.trim() || TYPE_HINTS[transaction.type] || 'A coin or item movement.';

  const fullWhen = (ts: string) =>
    new Date(ts).toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    });

  // The row whose detail modal is open. The modal owns no data of its own: it reads the same view the
  // table rendered, so a page change closes nothing it would then have to refetch.
  let detail = $state<InvasionTransaction | null>(null);
</script>

<div class="space-y-5">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <p class="text-xs text-zinc-500">
      {#if loaded}
        {total} {total === 1 ? 'transaction' : 'transactions'}{filtering ? ' match' : ''}
      {:else}&nbsp;{/if}
    </p>
    <Button variant="secondary" size="sm" disabled title="Reconciliation is not available yet">
      <RefreshCw class="h-3.5 w-3.5" />Reconcile
    </Button>
  </div>

  <div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]">
    <div class="min-w-0 lg:col-start-2 lg:row-start-1">
      {#if !loaded}
        <TransactionsTableSkeleton />
      {:else}
        <Card flush>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                  <th class={th}>Player</th>
                  <th class={th}>Item</th>
                  <th class="{th} w-32">Type</th>
                  <th class="{th} w-28 text-right">Coins</th>
                  <th class="{th} w-44">When</th>
                  <th class="{th} w-12"></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-800/30">
                {#each transactions as transaction (transaction.id)}
                  <tr class="transition-colors hover:bg-zinc-800/30">
                    <td class={td}>
                      <div class="flex items-center gap-2.5">
                        <Avatar
                          src={transaction.player_avatar_url}
                          name={transaction.player_name}
                          id={transaction.player_user_id || transaction.player_id}
                          size="sm"
                        />
                        <span class="min-w-0 leading-4">
                          <span class="block truncate text-xs font-semibold text-zinc-100">{transaction.player_name}</span>
                          <span class="block truncate text-[11px] text-zinc-500"
                            >{transaction.player_type === 'user' ? 'User' : 'System'}</span
                          >
                        </span>
                      </div>
                    </td>
                    <td class={td}>
                      <span class="block truncate text-xs text-zinc-200"
                        >{transaction.item_name ? titleCase(transaction.item_name) : 'Coins'}</span
                      >
                    </td>
                    <td class={td}>
                      <Badge tone={typeTone(transaction.type)}>{typeLabel(transaction.type)}</Badge>
                    </td>
                    <td
                      class="{td} text-right tabular-nums {transaction.amount > 0
                        ? 'text-emerald-400'
                        : transaction.amount < 0
                          ? 'text-red-400'
                          : 'text-zinc-500'}"
                    >
                      {signedCoins(transaction.amount)}
                    </td>
                    <td class="{td} text-zinc-400">{when(transaction.created_at)}</td>
                    <td class="{td} text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onclick={() => (detail = transaction)}
                        aria-label="View details of this transaction"
                        title="Details"
                      >
                        <Eye class="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                {:else}
                  <tr>
                    <td colspan="6" class="px-5 py-12 text-center">
                      <p class="text-sm font-semibold text-zinc-300">{filtering ? 'No transactions match' : 'No transactions yet'}</p>
                      <p class="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
                        {filtering
                          ? 'Try another item, player or type.'
                          : 'Coins and items move when players play rounds, and when a moderator grants an item.'}
                      </p>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class="border-t border-zinc-800/40">
            <Pagination
              {page}
              {limit}
              {total}
              onPage={next => (pageParam.value = next)}
              onLimit={next => {
                limitParam.value = next;
                pageParam.value = 1;
              }}
              disabled={loading}
            />
          </div>
        </Card>
      {/if}
    </div>

    <Card class="lg:col-start-1 lg:row-start-1">
      <div class="flex items-start justify-between gap-2">
        <SectionTitle icon={SlidersHorizontal} title="Filter" />
        {#if filtering}
          <Button variant="ghost" size="icon" onclick={clearFilters} aria-label="Clear filters" title="Clear filters">
            <X class="h-3.5 w-3.5" />
          </Button>
        {/if}
      </div>

      <div class="mt-3 space-y-3">
        <Input
          bind:value={searchText}
          oninput={commitSearch}
          icon={Search}
          placeholder="Search item or player"
          aria-label="Search transactions"
        />
        <div>
          <span class={label}>Type</span>
          <Select
            bind:value={typeFilter.value}
            options={TYPE_OPTIONS}
            placeholder="All types"
            label="Transaction type"
            class="w-full"
            onchange={() => (pageParam.value = 1)}
          />
        </div>
      </div>
    </Card>
  </div>

  <Modal show={detail !== null} onClose={() => (detail = null)}>
    {#if detail}
      <div class="flex items-start justify-between gap-3">
        <div class="flex min-w-0 items-center gap-2.5">
          <Avatar src={detail.player_avatar_url} name={detail.player_name} id={detail.player_user_id || detail.player_id} size="sm" />
          <span class="min-w-0 leading-4">
            <span class="block truncate text-sm font-semibold text-zinc-100">{detail.player_name}</span>
            <span class="block truncate text-[11px] text-zinc-500">{detail.player_type === 'user' ? 'User' : 'System'}</span>
          </span>
        </div>
        <Button variant="ghost" size="icon" onclick={() => (detail = null)} aria-label="Close details" title="Close">
          <X class="h-3.5 w-3.5" />
        </Button>
      </div>

      <ScrollPanel class="mt-4 max-h-[55vh]">
        <div class="space-y-1.5 pr-1">
          <div class="flex items-center justify-between gap-3 rounded-lg bg-zinc-800/30 px-3 py-2">
            <span class="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Type</span>
            <Badge tone={typeTone(detail.type)}>{typeLabel(detail.type)}</Badge>
          </div>
          <div class="flex items-center justify-between gap-3 rounded-lg bg-zinc-800/30 px-3 py-2">
            <span class="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Coins</span>
            <span
              class="text-xs tabular-nums {detail.amount > 0 ? 'text-emerald-400' : detail.amount < 0 ? 'text-red-400' : 'text-zinc-500'}"
              >{signedCoins(detail.amount)}</span
            >
          </div>
          <div class="flex items-center justify-between gap-3 rounded-lg bg-zinc-800/30 px-3 py-2">
            <span class="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Item</span>
            <span class="min-w-0 truncate text-xs text-zinc-200">{detail.item_name ? titleCase(detail.item_name) : 'Coins'}</span>
          </div>
          <div class="flex items-center justify-between gap-3 rounded-lg bg-zinc-800/30 px-3 py-2">
            <span class="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">When</span>
            <span class="text-xs text-zinc-300">{fullWhen(detail.created_at)}</span>
          </div>
          <div class="rounded-lg bg-zinc-800/30 px-3 py-2">
            <span class="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Detail</span>
            <p class="mt-1 text-xs leading-relaxed text-zinc-300">{typeHint(detail)}</p>
          </div>
          <div class="rounded-lg bg-zinc-800/30 px-3 py-2">
            <span class="block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">IDs</span>
            <p class="mt-1 break-all font-mono text-[11px] leading-relaxed text-zinc-400">
              {detail.player_user_id || detail.player_id}{#if detail.item_id}
                · {detail.item_id}{/if}
            </p>
          </div>
        </div>
      </ScrollPanel>
    {/if}
  </Modal>
</div>
