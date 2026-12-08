<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import Input from '$lib/components/Input.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import PremiumBadge from '$lib/components/PremiumBadge.svelte';
  import Select from '$lib/components/Select.svelte';
  import TableSkeleton from '$lib/components/TableSkeleton.svelte';
  import Toggle from '$lib/components/Toggle.svelte';
  import { api, type DevGuild, type DevGuildQuery } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { label, td, th } from '$lib/ui';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { Crown, Search, SlidersHorizontal, X } from '@lucide/svelte';
  import { untrack } from 'svelte';

  const cell = td.replace('h-11', 'h-16');

  const SORT_OPTIONS = [
    { value: 'joined_desc', label: 'Newest first' },
    { value: 'joined_asc', label: 'Oldest first' },
    { value: 'members_desc', label: 'Most members' },
    { value: 'name_asc', label: 'Name A–Z' },
  ];

  const pageParam = urlNumber('page');
  const qParam = urlParam('q');
  const premiumParam = urlParam('premium');
  const sortParam = urlParam('sort', 'joined_desc');

  const page = $derived(pageParam.value);
  const search = $derived(qParam.value);
  const premiumFilter = $derived(premiumParam.value === 'true' ? true : premiumParam.value === 'false' ? false : undefined);
  const sort = $derived(
    (SORT_OPTIONS.some(option => option.value === sortParam.value) ? sortParam.value : 'joined_desc') as DevGuildQuery['sort'],
  );

  let limit = $state(20);
  let rows: DevGuild[] = $state([]);
  let total = $state(0);
  let loading = $state(true);
  let loaded = $state(false);

  let searchText = $state(qParam.value);
  $effect(() => {
    searchText = qParam.value;
  });

  const hasFilters = $derived(!!(search.trim() || premiumParam.value || sortParam.value !== 'joined_desc'));

  let request = 0;
  async function load() {
    const mine = ++request;
    loading = true;
    try {
      const result = await api.dev.guilds({ page, limit, search: search.trim() || undefined, premium: premiumFilter, sort });
      if (mine !== request) return;
      rows = result.guilds;
      total = result.pagination.total;
      loaded = true;
    } catch (e: any) {
      if (mine === request) toast('error', e.message);
    } finally {
      if (mine === request) loading = false;
    }
  }

  $effect(() => {
    void [page, limit, search, premiumFilter, sort];
    untrack(() => void load());
  });

  const goTo = (p: number) => (pageParam.value = p);
  function setLimit(l: number) {
    limit = l;
    pageParam.value = 1;
  }
  const refilter = () => (pageParam.value = 1);
  let typing: ReturnType<typeof setTimeout>;
  function onSearch() {
    clearTimeout(typing);
    typing = setTimeout(() => {
      qParam.value = searchText.trim();
      refilter();
    }, 300);
  }
  const clear = () => router.setQuery({ q: null, premium: null, sort: null, page: null });

  const joined = (ts: string) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  let editing: DevGuild | null = $state(null);
  let manualPremium = $state(false);
  let untilInput = $state('');
  let saving = $state(false);

  function toLocalInput(iso: string | null): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function open(guild: DevGuild) {
    editing = guild;
    manualPremium = guild.manual_premium;
    untilInput = toLocalInput(guild.premium_until);
  }

  const previewPremium = $derived(manualPremium || (!!untilInput && new Date(untilInput).getTime() > Date.now()));

  async function save() {
    if (!editing || saving) return;
    saving = true;
    try {
      const updated = await api.dev.setPremium(editing.id, {
        premium: manualPremium,
        premium_until: untilInput ? new Date(untilInput).toISOString() : null,
      });
      rows = rows.map(row => (row.id === updated.id ? { ...row, ...updated } : row));
      editing = updated;
      toast('success', 'Premium updated', updated.premium ? 'This server now has the paid features.' : 'This server is on the free plan.');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }
</script>

<div class="flex flex-wrap items-center gap-3 mb-5">
  <Input
    bind:value={searchText}
    icon={Search}
    type="search"
    placeholder="Search servers"
    aria-label="Search servers"
    oninput={onSearch}
    class="w-full sm:w-72"
  />
  <Select
    bind:value={premiumParam.value}
    onchange={refilter}
    placeholder="All plans"
    label="Plan"
    options={[
      { value: 'true', label: 'Premium' },
      { value: 'false', label: 'Standard' },
    ]}
    class="w-40"
  />
  <Select bind:value={sortParam.value} onchange={refilter} label="Sort" options={SORT_OPTIONS} defaulted empty={false} class="w-44" />
  {#if hasFilters}
    <Button variant="ghost" onclick={clear}><X class="w-3.5 h-3.5" /> Clear</Button>
  {/if}
  <span class="ml-auto text-[11px] text-zinc-600">{loaded ? `${total.toLocaleString()} server${total === 1 ? '' : 's'}` : ''}</span>
</div>

{#if loaded && total === 0}
  {#if hasFilters}
    <EmptyState kind="search" title="No servers match these filters" description="Try a different search or plan." />
  {:else}
    <EmptyState kind="server" title="No servers yet" description="Servers appear here as soon as the bot joins them." />
  {/if}
{:else}
  <Card flush>
    {#if !loaded}
      <TableSkeleton
        columns={['w-72', 'w-24', 'w-24', 'w-32', 'w-40', '>w-28']}
        headings={['Server', 'Members', 'Modules', 'Joined', 'Plan', 'Configure']}
        kinds={['actor', 'text', 'text', 'text', 'pill', 'action']}
        rows={6}
        rowHeight="h-16"
      />
    {:else}
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
            <th class="{th} w-72">Server</th>
            <th class="{th} w-24">Members</th>
            <th class="{th} w-24">Modules</th>
            <th class="{th} w-32">Joined</th>
            <th class="{th} w-40">Plan</th>
            <th class="{th} w-28 text-right">Configure</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-zinc-800/40">
          {#each rows as guild (guild.id)}
            <tr class="transition-colors {guild.premium ? 'bg-amber-500/5 hover:bg-amber-500/10' : 'hover:bg-zinc-800/30'}">
              <td class={cell}>
                <div class="flex items-center gap-2.5 min-w-0">
                  {#if guild.premium}
                    <span class="flex h-9 w-1 shrink-0 rounded-full bg-gradient-to-b from-amber-300 to-amber-500/40" aria-hidden="true"
                    ></span>
                  {/if}
                  <Avatar src={guild.icon_url} name={guild.name} id={guild.id} size="sm" dim={!guild.bot_present} />
                  <div class="min-w-0 leading-4">
                    <p class="flex items-center gap-1.5 text-xs font-semibold text-zinc-100 truncate">
                      {#if guild.premium}<Crown class="w-3 h-3 shrink-0 text-amber-300" />{/if}
                      <span class="truncate">{guild.name}</span>
                    </p>
                    <p class="text-[11px] font-mono text-zinc-500 truncate">{guild.id}</p>
                  </div>
                </div>
              </td>
              <td class="{cell} text-zinc-400">{guild.member_count?.toLocaleString() ?? '—'}</td>
              <td class="{cell} text-zinc-400">{guild.installed_modules ?? 0}</td>
              <td class="{cell} text-zinc-500 whitespace-nowrap">{joined(guild.joined_at)}</td>
              <td class={cell}>
                <div class="flex flex-wrap items-center gap-1.5">
                  {#if guild.premium}
                    {#if guild.manual_premium}
                      <PremiumBadge />
                    {:else}
                      <PremiumBadge until={guild.premium_until} />
                    {/if}
                  {:else}
                    <Badge tone="neutral">Standard</Badge>
                  {/if}
                  {#if guild.manual_premium}
                    <span class="text-[10px] font-medium uppercase tracking-wide text-amber-400/70">Permanent</span>
                  {:else if guild.premium_until}
                    <span class="text-[10px] text-zinc-500"
                      >{guild.premium ? 'until' : 'expired'} {new Date(guild.premium_until).toLocaleDateString()}</span
                    >
                  {/if}
                  {#if !guild.bot_present}<Badge tone="danger">Not in server</Badge>{/if}
                </div>
              </td>
              <td class="{cell} text-right">
                <Button variant="soft" size="sm" onclick={() => open(guild)}>
                  <SlidersHorizontal class="w-3.5 h-3.5" /> Configure
                </Button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      <Pagination {page} {limit} {total} onPage={goTo} onLimit={setLimit} disabled={loading} />
    {/if}
  </Card>
{/if}

<Modal show={!!editing} onClose={() => !saving && (editing = null)}>
  {#if editing}
    <div class="flex items-start justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <Avatar src={editing.icon_url} name={editing.name} id={editing.id} />
        <div class="min-w-0">
          <p class="font-display text-base font-bold text-zinc-100 truncate">{editing.name}</p>
          <p class="text-[11px] font-mono text-zinc-500 truncate">{editing.id}</p>
        </div>
      </div>
      <Button variant="ghost" size="icon" onclick={() => (editing = null)} disabled={saving} aria-label="Close" title="Close">
        <X class="h-4 w-4" />
      </Button>
    </div>

    <div
      class="mt-4 flex items-center gap-2.5 rounded-xl px-4 py-3 ring-1 {previewPremium
        ? 'bg-amber-500/10 ring-amber-500/25'
        : 'bg-zinc-800/40 ring-zinc-700/50'}"
    >
      {#if previewPremium}<Crown class="h-4 w-4 shrink-0 text-amber-300" />{/if}
      <div class="min-w-0">
        <p class="text-xs font-semibold {previewPremium ? 'text-amber-200' : 'text-zinc-300'}">
          {previewPremium ? 'Premium' : 'Standard plan'}
        </p>
        <p class="text-[11px] text-zinc-500">
          {#if manualPremium}Permanent, set by hand.{:else if untilInput}Until {new Date(untilInput).toLocaleString()}.{:else}No paid
            features.{/if}
        </p>
      </div>
    </div>

    <div class="mt-5 space-y-5">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <p class="text-sm font-medium text-zinc-200">Permanent premium</p>
          <p class="mt-0.5 text-xs leading-relaxed text-zinc-500">
            The `premium` flag. Stays until you turn it off, whatever the date below says.
          </p>
        </div>
        <Toggle on={manualPremium} label="Permanent premium" onclick={() => (manualPremium = !manualPremium)} />
      </div>

      <div>
        <label for="dev-premium-until" class={label}>Premium until</label>
        <div class="flex flex-wrap items-center gap-2">
          <Input id="dev-premium-until" type="datetime-local" bind:value={untilInput} class="w-full sm:w-64" disabled={manualPremium} />
          {#if untilInput}
            <Button variant="ghost" size="sm" onclick={() => (untilInput = '')} disabled={manualPremium}
              ><X class="w-3.5 h-3.5" /> Clear date</Button
            >
          {/if}
        </div>
        <p class="mt-1.5 text-xs leading-relaxed text-zinc-500">
          A time-boxed grant. It ends on this date by itself; a past date means the server is standard again. Ignored while permanent
          premium is on.
        </p>
      </div>
    </div>

    <div class="mt-5 flex justify-end gap-2 border-t border-zinc-800/60 pt-4">
      <Button variant="ghost" onclick={() => (editing = null)} disabled={saving}>Cancel</Button>
      <Button variant="primary" onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save premium'}</Button>
    </div>
  {/if}
</Modal>
