<script lang="ts">
  import ItemsSkeleton from '$lib/modules/invasion/items/ItemsSkeleton.svelte';
  import PlayersSkeleton from '$lib/modules/invasion/players/PlayersSkeleton.svelte';
  import RoundsSkeleton from '$lib/modules/invasion/rounds/RoundsSkeleton.svelte';
  import TournamentSkeleton from '$lib/modules/invasion/tournament/TournamentSkeleton.svelte';
  import SettingsSkeleton from '$lib/modules/invasion/settings/SettingsSkeleton.svelte';
  import LeaderboardSkeleton from '$lib/modules/invasion/leaderboard/LeaderboardSkeleton.svelte';
  import TransactionsSkeleton from '$lib/modules/invasion/transactions/TransactionsSkeleton.svelte';
  import { urlParam } from '$lib/utils/url-param';

  // The whole Invasion page body while the installed-module list is still loading: the two tab groups, then the
  // shape of the view the address asks for (its stats, its settings, the item catalog, its players or its
  // transaction history).
  let { isAdmin }: { isAdmin: boolean } = $props();

  const tab = $derived(urlParam('tab', 'leaderboard').value);
</script>

<div class="flex flex-wrap items-center justify-between gap-3" aria-hidden="true">
  <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-800/50 ring-1 ring-zinc-700/50">
    {#each [40, 40] as width, n (n)}
      <div class="h-8 w-{width} rounded-lg bg-zinc-700/30 animate-pulse"></div>
    {/each}
  </div>
  <div class="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-800/50 ring-1 ring-zinc-700/50">
    {#each [24, 32, 20, 24, 40] as width, n (n)}
      <div class="h-8 w-{width} rounded-lg bg-zinc-700/30 animate-pulse"></div>
    {/each}
  </div>
</div>

<div class="mt-5 space-y-5" aria-hidden="true">
  {#if tab === 'settings'}
    <SettingsSkeleton />
  {:else if tab === 'items'}
    <ItemsSkeleton {isAdmin} />
  {:else if tab === 'players'}
    <PlayersSkeleton {isAdmin} />
  {:else if tab === 'transactions'}
    <TransactionsSkeleton />
  {:else if tab === 'rounds'}
    <RoundsSkeleton />
  {:else if tab === 'tournament'}
    <TournamentSkeleton />
  {:else}
    <LeaderboardSkeleton />
  {/if}
</div>
