<script lang="ts">
  /* eslint-disable svelte/no-at-html-tags -- renderMarkdown escapes the text before it adds any tag */
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import ChannelChip from '$lib/components/ChannelChip.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import Input from '$lib/components/Input.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import RoundsTableSkeleton from '$lib/modules/invasion/rounds/RoundsTableSkeleton.svelte';
  import { rewardLines, rewardMarks } from '$lib/modules/invasion/rounds/reward-lines';
  import { api, INVASION_TOURNAMENT_STAGES } from '$lib/api/endpoints';
  import type {
    InvasionPlayer,
    InvasionRound,
    InvasionRoundAction,
    InvasionRoundMvpCalculation,
    InvasionRoundPlayerOutcome,
    InvasionRoundPlayerStatus,
    InvasionRoundRoster,
    InvasionRoundRosterPlayer,
    InvasionRoundStatus,
    InvasionRoundType,
    InvasionTournament,
    InvasionTournamentRound,
    InvasionTournamentStage,
  } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { label, td, th } from '$lib/ui';
  import { renderMarkdown } from '$lib/utils/discord-markdown';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import {
    ChevronDown,
    Coins,
    Eye,
    Flag,
    HeartPulse,
    ScrollText,
    Search,
    SlidersHorizontal,
    Swords,
    Trophy,
    Users,
    X,
  } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';

  // The rounds of the invasion. A round is held in a channel or thread, has one kind, and is either
  // started or finished; opening a row shows its roster, where the running round can be finalized.
  let { guildId, isAdmin }: { guildId: string; isAdmin: boolean } = $props();

  const TYPE_LABELS: Record<InvasionRoundType, string> = {
    raid: 'Raid',
    challenge: 'Challenge',
    versus: 'Versus',
    mission: 'Mission',
    training: 'Training',
    tournament_round_of_16: 'Tournament (Round of 16)',
    tournament_quarterfinals: 'Tournament (Quarterfinals)',
    tournament_semifinals: 'Tournament (Semifinals)',
    tournament_final: 'Tournament (Final)',
  };
  const STATUS_LABELS: Record<InvasionRoundStatus, string> = {
    started: 'Started',
    finished: 'Finished',
  };
  const STATUS_TONES: Record<InvasionRoundStatus, 'info' | 'success'> = {
    started: 'info',
    finished: 'success',
  };
  const MVP_LABELS: Record<InvasionRoundMvpCalculation, string> = {
    performance: 'Performance',
    damage_dealt: 'Damage dealt',
  };
  const TYPE_OPTIONS = (Object.keys(TYPE_LABELS) as InvasionRoundType[]).map(value => ({ value, label: TYPE_LABELS[value] }));
  const STATUS_OPTIONS = (Object.keys(STATUS_LABELS) as InvasionRoundStatus[]).map(value => ({ value, label: STATUS_LABELS[value] }));

  const ROSTER_STATUS_LABELS: Record<InvasionRoundPlayerStatus, string> = {
    alive: 'Alive',
    dead: 'Dead',
  };
  const ROSTER_STATUS_TONES: Record<InvasionRoundPlayerStatus, 'success' | 'danger'> = {
    alive: 'success',
    dead: 'danger',
  };
  const ROSTER_STATUS_OPTIONS = (Object.keys(ROSTER_STATUS_LABELS) as InvasionRoundPlayerStatus[]).map(value => ({
    value,
    label: ROSTER_STATUS_LABELS[value],
  }));
  const OUTCOME_LABELS: Record<InvasionRoundPlayerOutcome, string> = { win: 'Won', draw: 'Drew', lose: 'Lost' };
  const OUTCOME_TONES: Record<InvasionRoundPlayerOutcome, 'success' | 'neutral' | 'danger'> = {
    win: 'success',
    draw: 'neutral',
    lose: 'danger',
  };

  const pageParam = urlNumber('page', 1);
  const limitParam = urlNumber('limit', 10);
  const typeFilter = urlParam('type');
  const statusFilter = urlParam('status');
  const roundParam = urlParam('round');
  const panelParam = urlParam('panel', 'players');
  const actionPageParam = urlNumber('apage', 1);
  const actionLimitParam = urlNumber('alimit', 10);

  const page = $derived(pageParam.value);
  const limit = $derived(limitParam.value);
  const actionPage = $derived(actionPageParam.value);
  const actionLimit = $derived(actionLimitParam.value);
  const filtering = $derived(Boolean(typeFilter.value || statusFilter.value));

  let rounds = $state<InvasionRound[]>([]);
  let total = $state(0);
  let loaded = $state(false);
  let loading = $state(false);
  let stopTarget = $state<InvasionRound | null>(null);
  let stopping = $state(false);
  // The counter drops any page answer the address has already left.
  let request = 0;

  // One round's fighters open at a time, under its own row. The open round lives in `?round=<id>`, so a
  // reload, Back and a pasted link land on the same roster. The search is typed freely and applied after
  // a pause, like the player table.
  const rosterId = $derived(roundParam.value || null);
  const panel = $derived<'players' | 'actions'>(panelParam.value === 'actions' ? 'actions' : 'players');
  let roster = $state<InvasionRoundRoster | null>(null);
  let rosterLoading = $state(false);
  let rosterRequest = 0;
  let rosterSearch = $state('');
  let rosterSearchText = $state('');
  let rosterStatus = $state('');
  let committing: ReturnType<typeof setTimeout>;

  // The round's battle log, one page at a time. `apage` and `alimit` live in the address like the roster's
  // round, so a reload or a link opens the same page of it.
  let actions = $state<InvasionRoundAction[]>([]);
  let actionsTotal = $state(0);
  let actionsLoading = $state(false);
  let actionRequest = 0;

  let reviveTarget = $state<InvasionRoundRosterPlayer | null>(null);
  let reviving = $state(false);
  let detailTarget = $state<InvasionRoundRosterPlayer | null>(null);

  // The tournament bracket and the two moderator actions around it: opening an event (eight first-round
  // pairs) and deciding a finished duel whose result was not a win or a loss.
  let tournament = $state<InvasionTournament | null>(null);
  let deciding = $state(false);
  let decideTarget = $state<InvasionRoundRoster | null>(null);
  let resultBusy = $state(false);
  let startingTournament = $state(false);
  let startOpen = $state(false);
  let tournamentPlayers = $state<InvasionPlayer[]>([]);
  let pairs = $state(Array.from({ length: 8 }, () => ({ first: '', second: '' })));

  const STAGE_LABELS: Record<InvasionTournamentStage, string> = {
    round_of_16: 'Round of 16',
    quarterfinals: 'Quarterfinals',
    semifinals: 'Semifinals',
    final: 'Final',
  };
  const stageRounds = (stage: InvasionTournamentStage): InvasionTournamentRound[] =>
    tournament?.rounds.filter(round => round.stage === stage) ?? [];
  const tournamentConsistent = $derived.by(() => {
    const ids = pairs.flatMap(pair => [pair.first, pair.second]).filter(Boolean);
    return ids.length === 16 && new Set(ids).size === 16;
  });
  const playerOptions = $derived(tournamentPlayers.map(player => ({ value: player.id, label: player.name })));
  const canDecide = (round: InvasionRound) =>
    isAdmin && round.status === 'finished' && (round.type === 'versus' || round.type.startsWith('tournament_'));
  const decidingTournament = $derived(Boolean(decideTarget?.round.type.startsWith('tournament_')));
  // The round the roster was last loaded for. Every `?key` change replaces the router's query object, so
  // an effect reading it wakes on any of them; this keeps a page switch from resetting the open round.
  let lastRound: string | null = null;

  // A pool bar stops at full even if a fighter somehow sits above its maximum.
  const poolPercent = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0);

  async function load() {
    const current = ++request;
    loading = true;
    try {
      const result = await api.invasion.rounds(guildId, {
        page,
        limit,
        type: (typeFilter.value || undefined) as InvasionRoundType | undefined,
        status: (statusFilter.value || undefined) as InvasionRoundStatus | undefined,
      });
      if (current !== request) return;
      rounds = result.rounds;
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
    void [guildId, page, limit, typeFilter.value, statusFilter.value];
    untrack(() => void load());
  });

  // The bracket is not paged; it loads once per guild and is refreshed by every action that can change it.
  $effect(() => {
    void guildId;
    untrack(() => void loadTournament());
  });

  function clearFilters() {
    router.setQuery({ type: null, status: null, page: null, round: null, panel: null, apage: null });
  }

  async function stopRound() {
    if (!stopTarget) return;
    const target = stopTarget;
    stopping = true;
    try {
      const { number } = await api.invasion.stopRound(guildId, target.id);
      stopTarget = null;
      toast('success', `Round #${number} finalized`, 'Its channel was told the round is over and the rewards were paid.');
      await load();
      await loadTournament();
      if (rosterId) await loadRoster();
      if (rosterId && panel === 'actions') await loadActions();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      stopping = false;
    }
  }

  async function loadTournament() {
    try {
      tournament = (await api.invasion.tournament(guildId)).tournament;
    } catch (e: any) {
      toast('error', e.message);
    }
  }

  async function openTournament() {
    startOpen = true;
    try {
      const result = await api.invasion.players(guildId, { page: 1, limit: 100, type: 'user' });
      tournamentPlayers = result.players;
    } catch (e: any) {
      toast('error', e.message);
    }
  }

  async function startTournament() {
    if (!tournamentConsistent) return;
    startingTournament = true;
    try {
      await api.invasion.startTournament(guildId, pairs);
      startOpen = false;
      pairs = Array.from({ length: 8 }, () => ({ first: '', second: '' }));
      toast('success', 'Tournament started', 'Eight first-round duels were opened.');
      await load();
      await loadTournament();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      startingTournament = false;
    }
  }

  async function openDecide(round: Pick<InvasionRound, 'id' | 'number'>) {
    try {
      decideTarget = await api.invasion.roundRoster(guildId, round.id, {});
      deciding = true;
    } catch (e: any) {
      toast('error', e.message);
    }
  }

  async function decide(winnerPlayerId: string | null) {
    if (!decideTarget) return;
    resultBusy = true;
    try {
      const { number } = await api.invasion.setRoundResult(guildId, decideTarget.round.id, winnerPlayerId);
      deciding = false;
      decideTarget = null;
      toast('success', `Round #${number} result saved`);
      await load();
      await loadTournament();
      if (rosterId) await loadRoster();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      resultBusy = false;
    }
  }

  const when = (ts: string) =>
    new Date(ts).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

  const at = (ts: string) => new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' });

  async function loadRoster() {
    const id = rosterId;
    if (!id) return;
    const current = ++rosterRequest;
    rosterLoading = true;
    try {
      const result = await api.invasion.roundRoster(guildId, id, {
        search: rosterSearch.trim() || undefined,
        status: (rosterStatus || undefined) as InvasionRoundPlayerStatus | undefined,
      });
      if (current !== rosterRequest) return;
      roster = result;
    } catch (e: any) {
      if (current !== rosterRequest) return;
      toast('error', e.message);
    } finally {
      if (current === rosterRequest) rosterLoading = false;
    }
  }

  function toggleRoster(round: InvasionRound) {
    if (rosterId === round.id) {
      closeRoster();
      return;
    }
    router.setQuery({ round: round.id, panel: null, apage: null });
  }

  function closeRoster() {
    router.setQuery({ round: null, panel: null, apage: null });
    detailTarget = null;
  }

  function showPanel(next: 'players' | 'actions') {
    router.setQuery({ panel: next === 'players' ? null : next, apage: null });
  }

  async function loadActions(pageNo = actionPage, size = actionLimit) {
    const id = rosterId;
    if (!id) return;
    const current = ++actionRequest;
    actionsLoading = true;
    try {
      const result = await api.invasion.roundActions(guildId, id, { page: pageNo, limit: size });
      if (current !== actionRequest) return;
      actions = result.actions;
      actionsTotal = result.pagination.total;
    } catch (e: any) {
      if (current !== actionRequest) return;
      toast('error', e.message);
    } finally {
      if (current === actionRequest) actionsLoading = false;
    }
  }

  // The open round follows the address: a click writes `?round`, and this reloads the roster for it. Closing
  // (or leaving the address) clears what was shown, and a new round starts a fresh search.
  $effect(() => {
    const id = roundParam.value;
    untrack(() => {
      if (id === lastRound) return;
      lastRound = id;
      rosterRequest++;
      actionRequest++;
      roster = null;
      actions = [];
      actionsTotal = 0;
      if (!id) return;
      rosterSearch = '';
      rosterSearchText = '';
      rosterStatus = '';
      void loadRoster();
    });
  });

  // The Actions tab loads its page when it is the one on screen; the players tab needs nothing here.
  $effect(() => {
    const id = rosterId;
    const view = panel;
    const pageNo = actionPage;
    const size = actionLimit;
    untrack(() => {
      if (!id || view !== 'actions') return;
      void loadActions(pageNo, size);
    });
  });

  function commitRosterSearch() {
    clearTimeout(committing);
    committing = setTimeout(() => {
      const next = rosterSearchText.trim();
      if (rosterSearch === next) return;
      rosterSearch = next;
      void loadRoster();
    }, 300);
  }

  async function revivePlayer() {
    if (!reviveTarget || !rosterId) return;
    const target = reviveTarget;
    reviving = true;
    try {
      await api.invasion.resurrectRoundPlayer(guildId, rosterId, target.id);
      reviveTarget = null;
      toast('success', `${target.name} is back up`, 'Full HP and mana, and every effect cleared.');
      await loadRoster();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      reviving = false;
    }
  }
</script>

<div class="space-y-5">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <p class="text-xs text-zinc-500">
      {#if loaded}
        {total} {total === 1 ? 'round' : 'rounds'}{filtering ? ' match' : ''}
      {:else}&nbsp;{/if}
    </p>
  </div>

  <Card>
    <div class="flex flex-wrap items-start justify-between gap-3">
      <SectionTitle icon={Trophy} title="Tournament" />
      {#if isAdmin && (!tournament || tournament.status === 'finished')}
        <Button variant="primary" size="sm" onclick={openTournament}>Start tournament</Button>
      {/if}
    </div>

    {#if !tournament}
      <p class="mt-3 text-xs leading-relaxed text-zinc-500">
        No tournament has been run yet. A tournament opens the round of 16 with eight pairs; after that the winners are paired by themselves
        until the final.
      </p>
    {:else}
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <Badge tone={tournament.status === 'finished' ? 'success' : 'info'}>{STAGE_LABELS[tournament.stage]}</Badge>
        <span class="text-xs text-zinc-500">{tournament.status === 'finished' ? 'Finished' : 'In progress'}</span>
        {#if tournament.winner_name}
          <Badge tone="warning">Winner · {tournament.winner_name}</Badge>
        {/if}
        <span class="text-[11px] text-zinc-600">Started {when(tournament.created_at)}</span>
      </div>

      <div class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {#each INVASION_TOURNAMENT_STAGES as stage (stage)}
          <div class="rounded-xl bg-zinc-800/20 p-2 ring-1 ring-zinc-800/60">
            <p class="px-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{STAGE_LABELS[stage]}</p>
            <div class="space-y-1.5">
              {#each stageRounds(stage) as round (round.id)}
                <div class="rounded-lg bg-zinc-900/60 p-2 ring-1 ring-zinc-800/60">
                  {#each round.players as fighter (fighter.player_id)}
                    <div
                      class="flex items-center justify-between gap-2 rounded px-1.5 py-0.5 {fighter.outcome === 'win'
                        ? 'bg-emerald-500/10'
                        : ''}"
                    >
                      <span class="flex min-w-0 items-center gap-1.5">
                        <span
                          class="h-1.5 w-1.5 shrink-0 rounded-full {fighter.outcome === 'win'
                            ? 'bg-emerald-400'
                            : fighter.outcome === 'lose'
                              ? 'bg-zinc-600'
                              : 'bg-amber-400'}"
                        ></span>
                        <span class="truncate text-xs {fighter.outcome === 'win' ? 'font-semibold text-zinc-100' : 'text-zinc-400'}"
                          >{fighter.name}</span
                        >
                      </span>
                      <span class="shrink-0 text-[10px] uppercase tracking-wide text-zinc-600">
                        {fighter.outcome === 'win'
                          ? 'Win'
                          : fighter.outcome === 'lose'
                            ? 'Loss'
                            : fighter.outcome === 'draw'
                              ? 'Draw'
                              : '—'}
                      </span>
                    </div>
                  {/each}
                  <div class="mt-1 flex items-center justify-between gap-2 border-t border-zinc-800/60 px-1.5 pt-1">
                    <span class="text-[10px] tabular-nums text-zinc-600"
                      >#{round.number} · {round.status === 'finished' ? 'Finished' : 'Live'}</span
                    >
                    {#if isAdmin && round.status === 'finished' && !round.winner_player_id}
                      <button
                        type="button"
                        class="cursor-pointer text-[10px] font-semibold text-blue-400 outline-none hover:text-blue-300 focus-visible:ring-2 focus-visible:ring-blue-500/50"
                        onclick={() => openDecide(round)}>Decide</button
                      >
                    {/if}
                  </div>
                </div>
              {:else}
                <p class="px-1 py-2 text-[11px] text-zinc-600">Not played yet.</p>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </Card>

  <div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]">
    <div class="min-w-0 lg:col-start-2 lg:row-start-1">
      {#if !loaded}
        <RoundsTableSkeleton />
      {:else}
        <Card flush>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                  <th class="{th} w-16">#</th>
                  <th class={th}>Type</th>
                  <th class="{th} w-28">Status</th>
                  <th class="{th} w-24 text-right">Players</th>
                  <th class="{th} w-36">MVP by</th>
                  <th class="{th} w-40">Channel</th>
                  <th class="{th} w-48">Started</th>
                  <th class="{th} w-12"></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-800/30">
                {#each rounds as round (round.id)}
                  <tr
                    class="cursor-pointer border-l-2 transition-colors {rosterId === round.id
                      ? 'border-blue-500/70 bg-blue-500/5'
                      : 'border-transparent hover:bg-zinc-800/30'}"
                    onclick={() => toggleRoster(round)}
                  >
                    <td class="{td} tabular-nums text-zinc-500">#{round.number}</td>
                    <td class={td}>
                      <div class="flex items-center gap-2.5">
                        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-800/60 text-zinc-400">
                          <ScrollText class="h-3.5 w-3.5" />
                        </span>
                        <span class="min-w-0 truncate text-xs font-semibold text-zinc-100">{TYPE_LABELS[round.type]}</span>
                      </div>
                    </td>
                    <td class={td}>
                      <Badge tone={STATUS_TONES[round.status]}>{STATUS_LABELS[round.status]}</Badge>
                    </td>
                    <td class="{td} text-right tabular-nums text-zinc-300">{round.player_count.toLocaleString('en-US')}</td>
                    <td class="{td} text-xs text-zinc-400">{MVP_LABELS[round.mvp_calculation]}</td>
                    <td class={td}>
                      {#if round.channel_id}
                        <div role="presentation" onclick={event => event.stopPropagation()} onkeydown={event => event.stopPropagation()}>
                          <ChannelChip
                            channel={round.channel_name ? { name: round.channel_name, type: round.channel_type ?? 0 } : undefined}
                          />
                        </div>
                      {:else}
                        <span class="text-xs text-zinc-600">Not set</span>
                      {/if}
                    </td>
                    <td class="{td} text-zinc-400">{when(round.created_at)}</td>
                    <td class="{td} w-12 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onclick={event => {
                          event.stopPropagation();
                          toggleRoster(round);
                        }}
                        aria-label={rosterId === round.id
                          ? `Hide the roster of round #${round.number}`
                          : `Show the roster of round #${round.number}`}
                        aria-expanded={rosterId === round.id}
                        title={rosterId === round.id ? 'Hide the roster' : 'Show the roster'}
                      >
                        <ChevronDown
                          class="h-4 w-4 transition-transform duration-200 {rosterId === round.id ? 'rotate-180 text-blue-400' : ''}"
                        />
                      </Button>
                    </td>
                  </tr>
                  {#if rosterId === round.id}
                    <tr>
                      <td colspan="8" class="p-0">
                        <div class="border-t border-zinc-800/40 bg-zinc-800/10 p-5" transition:slide={{ duration: 220, easing: cubicOut }}>
                          <div class="flex items-center justify-between gap-3 border-zinc-800/60">
                            <div class="flex items-center gap-1" role="tablist" aria-label="Round view">
                              {#each [{ id: 'players' as const, label: 'Players', icon: Users }, { id: 'actions' as const, label: 'Actions', icon: Swords }] as tab (tab.id)}
                                {@const Icon = tab.icon}
                                <button
                                  type="button"
                                  role="tab"
                                  aria-selected={panel === tab.id}
                                  onclick={() => showPanel(tab.id)}
                                  class="relative -mb-px inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 {panel ===
                                  tab.id
                                    ? 'text-zinc-100'
                                    : 'text-zinc-500 hover:text-zinc-300'}"
                                >
                                  <Icon class="h-3.5 w-3.5" />
                                  {tab.label}
                                  {#if tab.id === 'players'}
                                    <span class="text-[11px] text-zinc-500">{roster?.total ?? 0}</span>
                                  {/if}
                                  <span
                                    class="absolute inset-x-1 -bottom-px h-0.5 rounded-full transition-colors {panel === tab.id
                                      ? 'bg-blue-500'
                                      : 'bg-transparent'}"
                                    aria-hidden="true"
                                  ></span>
                                </button>
                              {/each}
                            </div>
                            <div class="flex items-center gap-1">
                              {#if canDecide(round)}
                                <Button variant="soft" size="sm" onclick={() => openDecide(round)} title="Decide who won this round">
                                  <Swords class="h-3.5 w-3.5" />
                                  Decide
                                </Button>
                              {/if}
                              <Button
                                variant="soft"
                                size="icon"
                                disabled={!isAdmin || round.status !== 'started'}
                                aria-label="Finalize round #{round.number}"
                                title={round.status !== 'started'
                                  ? 'Only a round in progress can be finalized'
                                  : isAdmin
                                    ? 'Finalize this round'
                                    : 'Admins only'}
                                onclick={() => (stopTarget = round)}
                              >
                                <Flag class="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>

                          {#if panel === 'players'}
                            <div class="mt-3 grid gap-2 sm:grid-cols-[1fr_12rem]">
                              <Input
                                bind:value={rosterSearchText}
                                oninput={commitRosterSearch}
                                icon={Search}
                                placeholder="Search by name or id"
                                aria-label="Search the roster"
                              />
                              <Select
                                bind:value={rosterStatus}
                                options={ROSTER_STATUS_OPTIONS}
                                placeholder="Everyone"
                                label="Fighter status"
                                class="w-full"
                                onchange={() => void loadRoster()}
                              />
                            </div>

                            {#if rosterLoading && !roster}
                              <p class="mt-4 py-6 text-center text-xs text-zinc-500">Loading the roster…</p>
                            {:else if !roster?.players.length}
                              <p class="mt-4 py-6 text-center text-xs text-zinc-500">
                                {rosterSearch || rosterStatus ? 'No fighter matches.' : 'Nobody joined this round.'}
                              </p>
                            {:else}
                              <div class="mt-3 overflow-x-auto rounded-xl ring-1 ring-zinc-800/60">
                                <table class="w-full text-sm">
                                  <thead>
                                    <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                                      <th class={th}>Fighter</th>
                                      <th class="{th} w-80">Stat</th>
                                      <th class="{th} w-32">State</th>
                                      <th class="{th} w-28">Outcome</th>
                                      <th class="{th} w-28 text-right">Damage</th>
                                      <th class="{th} w-20"></th>
                                    </tr>
                                  </thead>
                                  <tbody class="divide-y divide-zinc-800/30">
                                    {#each roster.players as fighter (fighter.id)}
                                      {@const canRevive = fighter.status === 'dead' && round.status === 'started' && isAdmin}
                                      <tr class="transition-colors hover:bg-zinc-800/30">
                                        <td class={td}>
                                          <div class="flex items-center gap-2.5">
                                            <Avatar src={fighter.avatar_url} name={fighter.name} id={fighter.user_id} size="sm" />
                                            <span class="min-w-0 leading-4">
                                              <span class="block truncate text-xs font-semibold text-zinc-100">{fighter.name}</span>
                                              <span class="block truncate text-[11px] text-zinc-500"
                                                >{fighter.type === 'user' ? fighter.user_id : 'System opponent'}</span
                                              >
                                            </span>
                                          </div>
                                        </td>
                                        <td class={td}>
                                          <div class="w-72 space-y-1.5">
                                            <div class="flex items-center gap-2">
                                              <span class="w-6 shrink-0 text-[10px] font-semibold tracking-wide text-rose-400">HP</span>
                                              <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                                                <div
                                                  class="h-full rounded-full bg-rose-500 transition-[width] duration-300"
                                                  style={`width: ${poolPercent(fighter.hp, fighter.max_hp)}%`}
                                                ></div>
                                              </div>
                                              <span class="w-28 shrink-0 text-right text-[11px] tabular-nums text-zinc-400"
                                                >{fighter.hp.toLocaleString('en-US')} / {fighter.max_hp.toLocaleString('en-US')}</span
                                              >
                                            </div>
                                            <div class="flex items-center gap-2">
                                              <span class="w-6 shrink-0 text-[10px] font-semibold tracking-wide text-sky-400">MP</span>
                                              <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                                                <div
                                                  class="h-full rounded-full bg-sky-500 transition-[width] duration-300"
                                                  style={`width: ${poolPercent(fighter.mana, fighter.max_mana)}%`}
                                                ></div>
                                              </div>
                                              <span class="w-28 shrink-0 text-right text-[11px] tabular-nums text-zinc-400"
                                                >{fighter.mana.toLocaleString('en-US')} / {fighter.max_mana.toLocaleString('en-US')}</span
                                              >
                                            </div>
                                          </div>
                                        </td>
                                        <td class={td}>
                                          <Badge tone={ROSTER_STATUS_TONES[fighter.status]}>{ROSTER_STATUS_LABELS[fighter.status]}</Badge>
                                        </td>
                                        <td class={td}>
                                          {#if fighter.outcome}
                                            <Badge tone={OUTCOME_TONES[fighter.outcome]}>{OUTCOME_LABELS[fighter.outcome]}</Badge>
                                          {:else}
                                            <span class="text-xs text-zinc-600">—</span>
                                          {/if}
                                        </td>
                                        <td class="{td} text-right tabular-nums text-zinc-300"
                                          >{fighter.damage_dealt.toLocaleString('en-US')}</td
                                        >
                                        <td class="{td} text-right">
                                          <div class="flex items-center justify-end gap-1">
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              disabled={!canRevive}
                                              onclick={() => (reviveTarget = fighter)}
                                              aria-label="Force resurrect {fighter.name}"
                                              title={!isAdmin
                                                ? 'Admins only'
                                                : fighter.status !== 'dead'
                                                  ? 'Only a dead fighter can be revived'
                                                  : round.status !== 'started'
                                                    ? 'Only a round in progress can revive'
                                                    : 'Force resurrect'}
                                            >
                                              <HeartPulse class="h-3.5 w-3.5 {canRevive ? 'text-emerald-400' : 'text-zinc-600'}" />
                                            </Button>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              onclick={() => (detailTarget = fighter)}
                                              aria-label="Show the details of {fighter.name}"
                                              title="Show details"
                                            >
                                              <Eye class="h-3.5 w-3.5 text-zinc-400" />
                                            </Button>
                                          </div>
                                        </td>
                                      </tr>
                                    {/each}
                                  </tbody>
                                </table>
                              </div>
                            {/if}
                          {:else}
                            <div class="mt-3 overflow-hidden rounded-xl ring-1 ring-zinc-800/60">
                              {#if actionsLoading && !actions.length}
                                <p class="py-8 text-center text-xs text-zinc-500">Loading the battle log…</p>
                              {:else if !actions.length}
                                <p class="py-8 text-center text-xs text-zinc-500">Nobody has taken a turn in this round yet.</p>
                              {:else}
                                <div class="overflow-x-auto">
                                  <table class="w-full text-sm">
                                    <thead>
                                      <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                                        <th class="{th} w-12 text-right">#</th>
                                        <th class="{th} w-56">Fighter</th>
                                        <th class={th}>Action</th>
                                        <th class="{th} w-24 text-right">Damage</th>
                                        <th class="{th} w-28">Result</th>
                                        <th class="{th} w-24 text-right">Time</th>
                                      </tr>
                                    </thead>
                                    <tbody class="divide-y divide-zinc-800/30">
                                      {#each actions as action (action.id)}
                                        <tr class="align-top transition-colors hover:bg-zinc-800/30">
                                          <td class="{td} text-right tabular-nums text-zinc-500">{action.order}</td>
                                          <td class={td}>
                                            <div class="flex items-center gap-2.5">
                                              <Avatar src={action.avatar_url} name={action.name} id={action.user_id} size="sm" />
                                              <span class="min-w-0 leading-4">
                                                <span class="block truncate text-xs font-semibold text-zinc-100">{action.name}</span>
                                                <span class="block truncate text-[11px] text-zinc-500">
                                                  {action.item_name ?? (action.type === 'user' ? 'Basic attack' : 'System opponent')}
                                                </span>
                                              </span>
                                            </div>
                                          </td>
                                          <td class="{td} min-w-[22rem] text-xs leading-relaxed text-zinc-300">
                                            <div class="space-y-0.5">{@html renderMarkdown(action.action)}</div>
                                          </td>
                                          <td class="{td} text-right tabular-nums text-zinc-300">
                                            {action.damage ? action.damage.toLocaleString('en-US') : '—'}
                                          </td>
                                          <td class={td}>
                                            {#if action.rejected}
                                              <Badge tone="danger">Rejected</Badge>
                                            {:else if action.skipped}
                                              <Badge tone="warning">Skipped</Badge>
                                            {:else if action.is_success}
                                              <Badge tone="success">Success</Badge>
                                            {:else}
                                              <Badge tone="neutral">Missed</Badge>
                                            {/if}
                                          </td>
                                          <td class="{td} text-right text-[11px] tabular-nums text-zinc-500" title={when(action.created_at)}
                                            >{at(action.created_at)}</td
                                          >
                                        </tr>
                                      {/each}
                                    </tbody>
                                  </table>
                                </div>
                                <Pagination
                                  page={actionPage}
                                  limit={actionLimit}
                                  total={actionsTotal}
                                  onPage={next => router.setQuery({ apage: next === 1 ? null : String(next) })}
                                  onLimit={next => router.setQuery({ alimit: next === 10 ? null : String(next), apage: null })}
                                  disabled={actionsLoading}
                                />
                              {/if}
                            </div>
                          {/if}
                        </div>
                      </td>
                    </tr>
                  {/if}
                {:else}
                  <tr>
                    <td colspan="8" class="px-5 py-12 text-center">
                      <p class="text-sm font-semibold text-zinc-300">{filtering ? 'No rounds match' : 'No rounds yet'}</p>
                      <p class="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
                        {filtering
                          ? 'Try another kind of round or state.'
                          : 'A round appears here once the invasion starts one in its channel or thread.'}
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
              onPage={next => router.setQuery({ page: next === 1 ? null : String(next), round: null, panel: null, apage: null })}
              onLimit={next =>
                router.setQuery({ limit: next === 10 ? null : String(next), page: null, round: null, panel: null, apage: null })}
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
        <div>
          <span class={label}>Type</span>
          <Select
            bind:value={typeFilter.value}
            options={TYPE_OPTIONS}
            placeholder="All types"
            label="Round type"
            class="w-full"
            onchange={() => router.setQuery({ page: null, round: null, panel: null, apage: null })}
          />
        </div>
        <div>
          <span class={label}>Status</span>
          <Select
            bind:value={statusFilter.value}
            options={STATUS_OPTIONS}
            placeholder="All states"
            label="Round status"
            class="w-full"
            onchange={() => router.setQuery({ page: null, round: null, panel: null, apage: null })}
          />
        </div>
      </div>
    </Card>
  </div>
</div>

<ConfirmModal
  show={Boolean(stopTarget)}
  title="Finalize round #{stopTarget?.number}?"
  confirmLabel="Finalize round"
  busyLabel="Finalizing…"
  busy={stopping}
  onConfirm={stopRound}
  onClose={() => (stopTarget = null)}
>
  <p>
    The round is marked finished, its rewards are paid to the fighters, and its channel is told the round is over. Nobody can take a turn in
    it afterwards; starting a new round is a separate step.
  </p>
</ConfirmModal>

<Modal show={Boolean(detailTarget)} wide onClose={() => (detailTarget = null)}>
  {#if detailTarget}
    {@const lines = rewardLines(detailTarget.reward_metadata)}
    {@const marks = rewardMarks(detailTarget.reward_metadata)}
    <div class="flex items-start justify-between gap-3">
      <div class="flex min-w-0 items-center gap-3">
        <Avatar src={detailTarget.avatar_url} name={detailTarget.name} id={detailTarget.user_id} size="lg" />
        <div class="min-w-0">
          <p class="truncate font-display text-base font-bold text-zinc-100">{detailTarget.name}</p>
          <p class="mt-0.5 truncate text-[11px] text-zinc-500">
            {detailTarget.type === 'user' ? detailTarget.user_id : 'System opponent'}
          </p>
        </div>
      </div>
      <Button variant="ghost" size="icon" onclick={() => (detailTarget = null)} aria-label="Close" title="Close">
        <X class="h-4 w-4" />
      </Button>
    </div>

    <div class="mt-3 flex flex-wrap items-center gap-1.5">
      <Badge tone={ROSTER_STATUS_TONES[detailTarget.status]}>{ROSTER_STATUS_LABELS[detailTarget.status]}</Badge>
      {#if detailTarget.outcome}
        <Badge tone="neutral">{OUTCOME_LABELS[detailTarget.outcome]}</Badge>
      {/if}
      <Badge tone="neutral">Level {detailTarget.level}</Badge>
      <Badge tone="neutral">{detailTarget.type === 'user' ? 'Member' : 'System'}</Badge>
    </div>

    <div class="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_18rem]">
      <div>
        <span class={label}>Vitals</span>
        <div class="mt-2 space-y-2 rounded-xl bg-zinc-800/30 p-3 ring-1 ring-zinc-800/60">
          <div class="flex items-center gap-2">
            <span class="w-6 shrink-0 text-[10px] font-semibold tracking-wide text-rose-400">HP</span>
            <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
              <div class="h-full rounded-full bg-rose-500" style={`width: ${poolPercent(detailTarget.hp, detailTarget.max_hp)}%`}></div>
            </div>
            <span class="w-28 shrink-0 text-right text-[11px] tabular-nums text-zinc-400"
              >{detailTarget.hp.toLocaleString('en-US')} / {detailTarget.max_hp.toLocaleString('en-US')}</span
            >
          </div>
          <div class="flex items-center gap-2">
            <span class="w-6 shrink-0 text-[10px] font-semibold tracking-wide text-sky-400">MP</span>
            <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
              <div class="h-full rounded-full bg-sky-500" style={`width: ${poolPercent(detailTarget.mana, detailTarget.max_mana)}%`}></div>
            </div>
            <span class="w-28 shrink-0 text-right text-[11px] tabular-nums text-zinc-400"
              >{detailTarget.mana.toLocaleString('en-US')} / {detailTarget.max_mana.toLocaleString('en-US')}</span
            >
          </div>
        </div>

        <span class="{label} mt-4 block">Combat</span>
        <div class="mt-2 grid grid-cols-3 gap-2">
          {#each [{ label: 'Attack', value: detailTarget.attack }, { label: 'Defense', value: detailTarget.defense }, { label: 'Agility', value: detailTarget.agility }, { label: 'Stamina', value: detailTarget.stamina }, { label: 'Accuracy', value: detailTarget.accuracy }, { label: 'Damage', value: detailTarget.damage_dealt }] as stat (stat.label)}
            <div class="rounded-lg bg-zinc-800/30 px-3 py-2 ring-1 ring-zinc-800/60">
              <p class="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{stat.label}</p>
              <p class="mt-0.5 text-sm font-semibold tabular-nums text-zinc-200">{stat.value.toLocaleString('en-US')}</p>
            </div>
          {/each}
        </div>
      </div>

      <div>
        <span class={label}>Reward</span>
        <div class="mt-2 rounded-xl bg-zinc-800/30 p-4 ring-1 ring-zinc-800/60">
          <div class="flex items-center gap-2">
            <Coins class="h-4 w-4 text-amber-300" />
            <span class="text-2xl font-bold tabular-nums text-amber-300">{detailTarget.reward_coins.toLocaleString('en-US')}</span>
            <span class="text-[11px] text-zinc-500">coins</span>
          </div>

          {#if marks.length}
            <div class="mt-2 flex flex-wrap gap-1.5">
              {#each marks as mark (mark)}
                <Badge tone="warning">{mark}</Badge>
              {/each}
            </div>
          {/if}

          {#if lines.length}
            <div class="mt-3 space-y-1.5 border-t border-zinc-800/60 pt-3">
              {#each lines as line (line.label)}
                <div class="flex items-center justify-between gap-3">
                  <span class="min-w-0 text-[11px] text-zinc-400">{line.label}</span>
                  <span
                    class="shrink-0 text-[11px] font-semibold tabular-nums {line.kind === 'penalty'
                      ? 'text-red-400'
                      : line.kind === 'cap'
                        ? 'text-amber-400'
                        : 'text-zinc-200'}"
                  >
                    {line.kind === 'penalty' ? '−' : line.kind === 'cap' ? '→' : '+'}{line.amount.toLocaleString('en-US')}
                  </span>
                </div>
              {/each}
            </div>
          {:else}
            <p class="mt-3 border-t border-zinc-800/60 pt-3 text-[11px] leading-relaxed text-zinc-500">
              {roster?.round.status === 'started'
                ? 'The round is still running; rewards are paid when it is finalized.'
                : detailTarget.reward_metadata.reward_type === 'training' || detailTarget.reward_metadata.reward_type === 'challenge'
                  ? 'Training and challenge rounds do not pay.'
                  : 'This round paid nothing.'}
            </p>
          {/if}

          {#if detailTarget.reward_metadata.drop_item_name}
            <p class="mt-3 rounded-lg bg-amber-400/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
              Found <strong class="font-semibold">{detailTarget.reward_metadata.drop_item_name}</strong>
            </p>
          {/if}
        </div>

        {#if detailTarget.performance_points > 0}
          <span class="{label} mt-4 block">Performance</span>
          <div class="mt-2 space-y-1.5 rounded-xl bg-zinc-800/30 p-3 ring-1 ring-zinc-800/60">
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-zinc-500">Points</span>
              <span class="text-sm font-semibold tabular-nums text-zinc-200">{detailTarget.performance_points.toFixed(2)}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-[11px] text-zinc-500">Actions</span>
              <span class="text-sm font-semibold tabular-nums text-zinc-200"
                >{detailTarget.performance_actions.toLocaleString('en-US')}</span
              >
            </div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</Modal>

<ConfirmModal
  show={Boolean(reviveTarget)}
  title="Force resurrect"
  confirmLabel="Resurrect"
  busyLabel="Resurrecting…"
  icon={HeartPulse}
  tone="primary"
  busy={reviving}
  onConfirm={revivePlayer}
  onClose={() => (reviveTarget = null)}
>
  <p>
    Brings <strong class="text-zinc-200">{reviveTarget?.name}</strong> back to life with full HP and mana, and clears every effect on them. It
    is kept in the audit log.
  </p>
</ConfirmModal>

<Modal show={startOpen} wide onClose={() => (startOpen = false)}>
  <div class="flex items-start justify-between gap-3">
    <div>
      <p class="font-display text-base font-bold text-zinc-100">Start a tournament</p>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        Pick the sixteen members of the round of 16, in eight pairs. Every later stage is paired from the winners by itself.
      </p>
    </div>
    <Button variant="ghost" size="icon" onclick={() => (startOpen = false)} aria-label="Close" title="Close">
      <X class="h-4 w-4" />
    </Button>
  </div>

  <div class="mt-4 max-h-[60vh] overflow-y-auto pr-1">
    <div class="grid gap-2 sm:grid-cols-2">
      {#each pairs as pair, index (index)}
        <div class="rounded-xl bg-zinc-800/30 p-2 ring-1 ring-zinc-800/60">
          <p class="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Pair {index + 1}</p>
          <div class="space-y-1.5">
            <Select
              bind:value={pair.first}
              options={playerOptions}
              placeholder="First fighter"
              label={`Pair ${index + 1} first fighter`}
              class="w-full"
            />
            <Select
              bind:value={pair.second}
              options={playerOptions}
              placeholder="Second fighter"
              label={`Pair ${index + 1} second fighter`}
              class="w-full"
            />
          </div>
        </div>
      {/each}
    </div>
  </div>

  <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/60 pt-4">
    <p class="text-[11px] {tournamentConsistent ? 'text-emerald-400' : 'text-zinc-500'}">
      {tournamentConsistent ? 'Sixteen different members are picked.' : 'Pick sixteen different members to open the bracket.'}
    </p>
    <div class="flex items-center gap-2">
      <Button variant="ghost" size="sm" onclick={() => (startOpen = false)}>Cancel</Button>
      <Button variant="primary" size="sm" disabled={!tournamentConsistent || startingTournament} onclick={startTournament}>
        {startingTournament ? 'Starting…' : 'Start tournament'}
      </Button>
    </div>
  </div>
</Modal>

<Modal show={deciding && Boolean(decideTarget)} onClose={() => ((deciding = false), (decideTarget = null))}>
  {#if decideTarget}
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="font-display text-base font-bold text-zinc-100">Decide round #{decideTarget.round.number}</p>
        <p class="mt-1 text-xs leading-relaxed text-zinc-500">
          The round ended without a winner. Pick who won it; the reward and the bracket follow the decision.
        </p>
      </div>
      <Button variant="ghost" size="icon" onclick={() => ((deciding = false), (decideTarget = null))} aria-label="Close" title="Close">
        <X class="h-4 w-4" />
      </Button>
    </div>

    <div class="mt-4 space-y-2">
      {#each decideTarget.players as fighter (fighter.id)}
        <button
          type="button"
          class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-zinc-800/30 px-3 py-2 text-left outline-none ring-1 ring-zinc-800/60 transition-colors hover:bg-zinc-800/60 focus-visible:ring-2 focus-visible:ring-blue-500/50 disabled:opacity-50"
          disabled={resultBusy}
          onclick={() => decide(fighter.player_id)}
        >
          <span class="flex min-w-0 items-center gap-2.5">
            <Avatar src={fighter.avatar_url} name={fighter.name} id={fighter.user_id} size="sm" />
            <span class="min-w-0">
              <span class="block truncate text-xs font-semibold text-zinc-100">{fighter.name}</span>
              <span class="block text-[11px] text-zinc-500">
                {fighter.outcome === 'win' ? 'Marked winner' : fighter.outcome === 'lose' ? 'Marked loser' : 'No result yet'}
              </span>
            </span>
          </span>
          <Badge tone="success">Winner</Badge>
        </button>
      {/each}
    </div>

    {#if !decidingTournament}
      <div class="mt-3 border-t border-zinc-800/60 pt-3">
        <Button variant="ghost" size="sm" disabled={resultBusy} onclick={() => decide(null)}>Declare a draw</Button>
      </div>
    {/if}
  {/if}
</Modal>
