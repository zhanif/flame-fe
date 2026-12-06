<script lang="ts">
  import PageHeader from '$lib/components/PageHeader.svelte';
  import Tabs from '$lib/components/Tabs.svelte';
  import WarningBanner from '$lib/components/WarningBanner.svelte';
  import ItemsTab from '$lib/modules/invasion/items/ItemsTab.svelte';
  import PlayersTab from '$lib/modules/invasion/players/PlayersTab.svelte';
  import RoundsTab from '$lib/modules/invasion/rounds/RoundsTab.svelte';
  import TournamentTab from '$lib/modules/invasion/tournament/TournamentTab.svelte';
  import SettingsSkeleton from '$lib/modules/invasion/settings/SettingsSkeleton.svelte';
  import SettingsTab from '$lib/modules/invasion/settings/SettingsTab.svelte';
  import LeaderboardSkeleton from '$lib/modules/invasion/leaderboard/LeaderboardSkeleton.svelte';
  import LeaderboardTab from '$lib/modules/invasion/leaderboard/LeaderboardTab.svelte';
  import TransactionsTab from '$lib/modules/invasion/transactions/TransactionsTab.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionConfig, InvasionOverview } from '$lib/api/endpoints';
  import { BarChart3, Coins, Package, ScrollText, Settings, Trophy, Users } from '@lucide/svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { urlParam } from '$lib/utils/url-param';
  import { onMount } from 'svelte';

  let { guildId, isAdmin }: { guildId: string; isAdmin: boolean } = $props();

  const tabParam = urlParam('tab', 'leaderboard');
  const tab = $derived(tabParam.value);

  let overview: InvasionOverview | null = $state(null);
  let config: InvasionConfig | null = $state(null);
  let loading = $state(true);

  onMount(async () => {
    const [counts, settings] = await Promise.allSettled([api.invasion.overview(guildId), api.invasion.config(guildId)]);
    if (counts.status === 'fulfilled') overview = counts.value;
    if (settings.status === 'fulfilled') config = settings.value;
    else toast('error', settings.reason?.message ?? 'Could not load the invasion settings');
    loading = false;
  });

  const tabs = [
    { id: 'leaderboard', label: 'Leaderboard', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const dataTabs = [
    { id: 'rounds', label: 'Rounds', icon: ScrollText },
    { id: 'tournament', label: 'Tournament', icon: Trophy },
    { id: 'items', label: 'Items', icon: Package },
    { id: 'players', label: 'Players', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: Coins },
  ];
</script>

<PageHeader module="invasion" description="Your server's invasion at a glance" />

<Tabs bind:value={tabParam.value} {tabs} right={dataTabs} />

<div class="mt-5 space-y-5">
  {#if config}
    <WarningBanner warnings={config.warnings} />
  {/if}

  {#if tab === 'leaderboard'}
    {#if loading}
      <LeaderboardSkeleton />
    {:else}
      <LeaderboardTab {overview} />
    {/if}
  {:else if tab === 'settings'}
    {#if config}
      <SettingsTab {guildId} {config} {isAdmin} onSaved={next => (config = next)} />
    {:else}
      <SettingsSkeleton />
    {/if}
  {:else if tab === 'items'}
    <ItemsTab {guildId} {isAdmin} />
  {:else if tab === 'rounds'}
    <RoundsTab {guildId} {isAdmin} />
  {:else if tab === 'tournament'}
    <TournamentTab {guildId} {isAdmin} />
  {:else if tab === 'players'}
    <PlayersTab {guildId} {config} {isAdmin} />
  {:else if tab === 'transactions'}
    <TransactionsTab {guildId} />
  {/if}
</div>
