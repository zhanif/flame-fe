<script lang="ts">
  import Badge from '$lib/components/Badge.svelte';
  import Card from '$lib/components/Card.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import Input from '$lib/components/Input.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import TableSkeleton from '$lib/components/TableSkeleton.svelte';
  import Tabs from '$lib/components/Tabs.svelte';
  import {
    api,
    type DevAuditAttempt,
    type DevAuditLogin,
    type DevAuditResult,
    type DevAuditSession,
    type DevAuditTab,
  } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { td, th } from '$lib/ui';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { KeyRound, LogIn, Search, ShieldCheck } from '@lucide/svelte';
  import { untrack } from 'svelte';

  const cell = td.replace('h-11', 'h-14');

  const TABS = [
    { id: 'sessions', label: 'Sessions', icon: ShieldCheck },
    { id: 'logins', label: 'Sign-ins', icon: LogIn },
    { id: 'attempts', label: 'Attempts', icon: KeyRound },
  ] as const;

  const pageParam = urlNumber('page');
  const qParam = urlParam('q');
  const tabParam = urlParam('tab', 'sessions');

  const rawTab = $derived(tabParam.value as DevAuditTab);
  const tab = $derived(TABS.some(item => item.id === rawTab) ? rawTab : 'sessions');
  const page = $derived(pageParam.value);
  const search = $derived(qParam.value);

  const tabBinding = {
    get value() {
      return tab;
    },
    set value(next: string) {
      if (next === tab) return;
      tabParam.value = next;
      pageParam.value = 1;
    },
  };

  let limit = $state(20);
  let result: DevAuditResult | null = $state(null);
  let loading = $state(true);
  let loaded = $state(false);

  let searchText = $state(qParam.value);
  $effect(() => {
    searchText = qParam.value;
  });

  let request = 0;
  async function load() {
    const mine = ++request;
    loading = true;
    try {
      const res = await api.dev.audit({ tab, page, limit, search: search.trim() || undefined });
      if (mine !== request) return;
      result = res;
      loaded = true;
    } catch (e: any) {
      if (mine === request) toast('error', e.message);
    } finally {
      if (mine === request) loading = false;
    }
  }

  $effect(() => {
    void [tab, page, limit, search];
    untrack(() => void load());
  });

  // The compiler narrows `result` to null at the top level (it is only ever set in async code), so read it
  // through a typed copy, the same way the bot profile card does.
  const data = $derived.by((): DevAuditResult | null => result);
  const ready = $derived(loaded && data?.tab === tab);
  const total = $derived(data?.pagination.total ?? 0);
  const sessions = $derived((data?.tab === 'sessions' ? data.rows : []) as DevAuditSession[]);
  const logins = $derived((data?.tab === 'logins' ? data.rows : []) as DevAuditLogin[]);
  const attempts = $derived((data?.tab === 'attempts' ? data.rows : []) as DevAuditAttempt[]);

  const tabs = $derived(
    TABS.map(item => ({
      id: item.id,
      label: item.label,
      icon: item.icon,
      count: data ? data.counts[item.id] : null,
    })),
  );

  const goTo = (p: number) => (pageParam.value = p);
  function setLimit(l: number) {
    limit = l;
    pageParam.value = 1;
  }
  let typing: ReturnType<typeof setTimeout>;
  function onSearch() {
    clearTimeout(typing);
    typing = setTimeout(() => {
      qParam.value = searchText.trim();
      pageParam.value = 1;
    }, 300);
  }
  const hasSearch = $derived(!!search.trim());

  const when = (ts: string) => new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  function device(row: DevAuditSession | DevAuditLogin): string {
    if ('device' in row && row.device) return row.device;
    const ua = row.user_agent;
    if (!ua) return 'Unknown device';
    const browser = /(Edg|Chrome|Firefox|Safari)\//.exec(ua)?.[1] ?? 'Browser';
    const os = /Windows|Android|iPhone|Mac OS X|Linux/.exec(ua)?.[0];
    const name = os === 'Mac OS X' ? 'macOS' : os === 'iPhone' ? 'iOS' : os;
    return name ? `${browser} · ${name}` : browser;
  }

  const placeholder = $derived(
    tab === 'attempts' ? 'Search account, reason or IP' : tab === 'logins' ? 'Search account or IP' : 'Search account, device or IP',
  );
</script>

{#snippet devUser(name: string, sub: string | null)}
  <div class="flex items-center gap-2.5 min-w-0">
    <div
      class="flex items-center justify-center w-8 h-8 shrink-0 rounded-full bg-emerald-500/10 text-emerald-300 font-display text-xs font-bold ring-1 ring-emerald-500/20"
    >
      {name.charAt(0).toUpperCase()}
    </div>
    <div class="min-w-0 leading-4">
      <p class="text-xs font-semibold text-zinc-100 truncate">{name}</p>
      {#if sub}<p class="text-[11px] text-zinc-500 truncate">{sub}</p>{/if}
    </div>
  </div>
{/snippet}

<div class="flex flex-wrap items-center justify-between gap-3 mb-5">
  <Tabs bind:value={tabBinding.value} {tabs} />
  <div class="flex items-center gap-3">
    <Input
      bind:value={searchText}
      icon={Search}
      type="search"
      {placeholder}
      aria-label={placeholder}
      oninput={onSearch}
      class="w-full sm:w-72"
    />
    {#if hasSearch}
      <button
        type="button"
        onclick={() => router.setQuery({ q: null, page: null })}
        class="text-xs font-medium text-zinc-500 hover:text-zinc-200 cursor-pointer whitespace-nowrap"
      >
        Clear
      </button>
    {/if}
  </div>
</div>

{#if ready && total === 0}
  {#if hasSearch}
    <EmptyState kind="search" title="Nothing matches this search" description="Try a different name, IP or reason." />
  {:else}
    <EmptyState
      kind="log"
      title={tab === 'sessions' ? 'No sessions yet' : tab === 'logins' ? 'No sign-ins yet' : 'No attempts yet'}
      description="Dev portal activity will show up here as accounts use it."
    />
  {/if}
{:else}
  <Card flush>
    {#if !ready}
      <TableSkeleton columns={['w-56', 'flex-1', 'w-36', 'w-40', 'w-32']} rows={6} rowHeight="h-14" />
    {:else if tab === 'sessions'}
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
            <th class="{th} w-56">Account</th>
            <th class={th}>Device</th>
            <th class="{th} w-36">IP</th>
            <th class="{th} w-40">Signed in</th>
            <th class="{th} w-40">Last seen</th>
            <th class="{th} w-32">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-zinc-800/30">
          {#each sessions as row (row.id)}
            <tr class="hover:bg-zinc-800/30 transition-colors">
              <td class={cell}>
                {@render devUser(
                  row.user?.display_name || row.user?.username || 'Unknown account',
                  row.user ? `@${row.user.username}` : null,
                )}
              </td>
              <td class="{cell} text-zinc-400 truncate max-w-56" title={row.user_agent ?? undefined}>{device(row)}</td>
              <td class="{cell} text-zinc-500 font-mono text-[11px]">{row.ip ?? '—'}</td>
              <td class="{cell} text-zinc-500 whitespace-nowrap">{when(row.created_at)}</td>
              <td class="{cell} text-zinc-500 whitespace-nowrap">{when(row.last_seen_at)}</td>
              <td class={cell}>
                {#if row.active}<Badge tone="success">Active</Badge>
                {:else if row.revoked_at}<Badge tone="danger">Signed out</Badge>
                {:else}<Badge tone="neutral">Expired</Badge>{/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else if tab === 'logins'}
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
            <th class="{th} w-56">Account</th>
            <th class={th}>Device</th>
            <th class="{th} w-36">IP</th>
            <th class="{th} w-40">Signed in</th>
            <th class="{th} w-40">Signed out</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-zinc-800/30">
          {#each logins as row (row.id)}
            <tr class="hover:bg-zinc-800/30 transition-colors">
              <td class={cell}>
                {@render devUser(
                  row.user?.display_name || row.user?.username || 'Unknown account',
                  row.user ? `@${row.user.username}` : null,
                )}
              </td>
              <td class="{cell} text-zinc-400 truncate max-w-64" title={row.user_agent ?? undefined}>{device(row)}</td>
              <td class="{cell} text-zinc-500 font-mono text-[11px]">{row.ip ?? '—'}</td>
              <td class="{cell} text-zinc-500 whitespace-nowrap">{when(row.created_at)}</td>
              <td class="{cell} whitespace-nowrap">
                {#if row.logged_out_at}<span class="text-zinc-500">{when(row.logged_out_at)}</span>
                {:else}<Badge tone="success">Still signed in</Badge>{/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
            <th class="{th} w-56">Account</th>
            <th class="{th} w-28">Result</th>
            <th class="{th} w-44">Reason</th>
            <th class="{th} w-36">IP</th>
            <th class={th}>When</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-zinc-800/30">
          {#each attempts as row (row.id)}
            <tr class="hover:bg-zinc-800/30 transition-colors">
              <td class={cell}>
                {@render devUser(row.user?.display_name || row.username, row.user ? `@${row.user.username}` : 'No matching account')}
              </td>
              <td class={cell}>
                {#if row.success}<Badge tone="success">Success</Badge>{:else}<Badge tone="danger">Failed</Badge>{/if}
              </td>
              <td class="{cell} text-zinc-400">{row.reason ?? '—'}</td>
              <td class="{cell} text-zinc-500 font-mono text-[11px]">{row.ip ?? '—'}</td>
              <td class="{cell} text-zinc-500 whitespace-nowrap">{when(row.created_at)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}

    {#if ready}
      <Pagination {page} {limit} {total} onPage={goTo} onLimit={setLimit} disabled={loading} />
    {/if}
  </Card>
{/if}
