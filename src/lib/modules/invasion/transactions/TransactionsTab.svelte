<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Input from '$lib/components/Input.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import TransactionsTableSkeleton from '$lib/modules/invasion/transactions/TransactionsTableSkeleton.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionTransaction, InvasionTransactionType } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { label, td, th } from '$lib/ui';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { RefreshCw, Search, SlidersHorizontal, X } from '@lucide/svelte';
  import { untrack } from 'svelte';

  // The coin and item history of the invasion. Each row is one movement: a purchase, a sale, a reward,
  // a refund or an item an admin granted. It is read-only, and the search matches the item snapshot or
  // the player's stored name, so a page stays findable after an item is renamed or removed.
  let { guildId }: { guildId: string } = $props();

  const TYPE_LABELS: Record<InvasionTransactionType, string> = {
    purchase: 'Purchase',
    sale: 'Sale',
    reward: 'Reward',
    refund: 'Refund',
    admin: 'Admin grant',
    grant: 'Grant',
    claim: 'Claim',
  };
  const TYPE_TONES: Record<InvasionTransactionType, 'success' | 'warning' | 'neutral' | 'brand' | 'info' | 'accent'> = {
    purchase: 'info',
    sale: 'success',
    reward: 'accent',
    refund: 'warning',
    admin: 'brand',
    grant: 'neutral',
    claim: 'accent',
  };
  const TYPE_OPTIONS = (Object.keys(TYPE_LABELS) as InvasionTransactionType[]).map(value => ({
    value,
    label: TYPE_LABELS[value],
  }));

  const pageParam = urlNumber('page', 1);
  const limitParam = urlNumber('limit', 10);
  const qFilter = urlParam('q');
  const typeFilter = urlParam('type');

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
    router.setQuery({ q: null, type: null, page: null });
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
                      <span class="block truncate text-xs text-zinc-200">{transaction.item_name ?? 'Coins'}</span>
                    </td>
                    <td class={td}>
                      <Badge tone={TYPE_TONES[transaction.type]}>{TYPE_LABELS[transaction.type]}</Badge>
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
                  </tr>
                {:else}
                  <tr>
                    <td colspan="5" class="px-5 py-12 text-center">
                      <p class="text-sm font-semibold text-zinc-300">{filtering ? 'No transactions match' : 'No transactions yet'}</p>
                      <p class="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
                        {filtering
                          ? 'Try another item, player or type.'
                          : 'Coins and items move when players play rounds, and when an admin grants an item.'}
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
</div>
