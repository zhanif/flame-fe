<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import Tabs from '$lib/components/Tabs.svelte';
  import TournamentBracket from '$lib/modules/invasion/tournament/TournamentBracket.svelte';
  import TournamentTableSkeleton from '$lib/modules/invasion/tournament/TournamentTableSkeleton.svelte';
  import { api, INVASION_TOURNAMENT_STAGES } from '$lib/api/endpoints';
  import type {
    InvasionPlayer,
    InvasionRoundRoster,
    InvasionTournament,
    InvasionTournamentRow,
    InvasionTournamentRound,
    InvasionTournamentStage,
    InvasionTournamentStatus,
  } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { label, td, th } from '$lib/ui';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { ChevronDown, Download, Hash, MessagesSquare, Network, ScrollText, SlidersHorizontal, Swords, Trophy, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';

  // The tournament events of the invasion. An event is a bracket of duels managed as a whole; each of its
  // duels is still an ordinary round whose roster and battle log live on the Rounds tab.
  let { guildId, isAdmin }: { guildId: string; isAdmin: boolean } = $props();

  const STAGE_LABELS: Record<InvasionTournamentStage, string> = {
    round_of_16: 'Round of 16',
    quarterfinals: 'Quarterfinals',
    semifinals: 'Semifinals',
    final: 'Final',
  };
  const PAIR_COUNTS: Record<InvasionTournamentStage, number> = {
    round_of_16: 8,
    quarterfinals: 4,
    semifinals: 2,
    final: 1,
  };
  const STATUS_LABELS: Record<InvasionTournamentStatus, string> = {
    started: 'In progress',
    finished: 'Finished',
  };
  const STATUS_TONES: Record<InvasionTournamentStatus, 'info' | 'success'> = {
    started: 'info',
    finished: 'success',
  };
  const STAGE_OPTIONS = INVASION_TOURNAMENT_STAGES.map(stage => ({ value: stage, label: STAGE_LABELS[stage] }));
  const STATUS_OPTIONS = (Object.keys(STATUS_LABELS) as InvasionTournamentStatus[]).map(value => ({
    value,
    label: STATUS_LABELS[value],
  }));

  const pageParam = urlNumber('tpage', 1);
  const limitParam = urlNumber('tlimit', 10);
  const statusFilter = urlParam('tstatus');
  const stageFilter = urlParam('tstage');
  const openParam = urlParam('open');

  const page = $derived(pageParam.value);
  const limit = $derived(limitParam.value);
  const openId = $derived(openParam.value || null);
  const filtering = $derived(Boolean(statusFilter.value || stageFilter.value));

  let tournaments = $state<InvasionTournamentRow[]>([]);
  let total = $state(0);
  let loaded = $state(false);
  let loading = $state(false);
  let request = 0;

  let bracket = $state<InvasionTournament | null>(null);
  let bracketLoading = $state(false);
  let bracketRequest = 0;
  let lastOpen: string | null = null;

  let startingTournament = $state(false);
  let startOpen = $state(false);
  let tournamentPlayers = $state<InvasionPlayer[]>([]);
  let pairs = $state(Array.from({ length: 8 }, () => ({ first: '', second: '' })));
  let startStage = $state<string>('round_of_16');
  // A final is one duel, so it can be followed in the invasion channel itself instead of a thread of its own.
  let finalThread = $state(false);

  let deciding = $state(false);
  let decideTarget = $state<InvasionRoundRoster | null>(null);
  let resultBusy = $state(false);

  // Advancing is a deliberate click: the next stage opens only when every duel of the current one is
  // decided, and a final is the one stage that asks where it is fought.
  let advancing = $state(false);
  let advanceOpen = $state(false);
  let advanceThread = $state(true);

  let exporting = $state(false);
  let bracketView: TournamentBracket | undefined = $state();
  let view = $state<'rounds' | 'preview'>('preview');

  const VIEW_TABS = [
    { id: 'rounds', label: 'Rounds', icon: ScrollText },
    { id: 'preview', label: 'Preview', icon: Network },
  ];
  // Matches the Rounds tab's own default page size, so a located page is the one it lands on.
  const ROUNDS_PAGE_LIMIT = 10;

  // A round of the event is an ordinary round: opening it leaves this tab and unfolds that row on the Rounds tab.
  // The list is newest first, so the page that holds the row depends on how many rounds come before it.
  async function openRound(round: Pick<InvasionTournamentRound, 'id'>) {
    const page = await api.invasion
      .locateRound(guildId, round.id, ROUNDS_PAGE_LIMIT)
      .then(located => located.page)
      .catch(() => null);
    router.setQuery({
      tab: 'rounds',
      round: round.id,
      rtype: null,
      status: null,
      page: page === null ? null : String(page),
      limit: null,
      panel: null,
      apage: null,
    });
  }

  // One column per stage the event runs through, from the stage it opened at to the final. A duel the event has not
  // reached yet keeps its slot as TBD, so the board mirrors the bracket without inventing rounds.
  const board = $derived(
    (bracket ? INVASION_TOURNAMENT_STAGES.slice(INVASION_TOURNAMENT_STAGES.indexOf(bracket.start_stage)) : []).map(stage => {
      const rounds = (bracket?.rounds ?? [])
        .filter(round => round.stage === stage)
        .slice()
        .sort((a, b) => a.number - b.number);
      const expected = PAIR_COUNTS[stage];
      return {
        stage,
        label: STAGE_LABELS[stage],
        rounds,
        expected,
        decided: rounds.filter(round => round.winner_player_id).length,
        placeholders: Math.max(0, expected - rounds.length),
      };
    }),
  );

  async function exportBracket() {
    if (!bracketView || exporting) return;
    exporting = true;
    try {
      await bracketView.download();
    } finally {
      exporting = false;
    }
  }

  const pairCount = $derived(PAIR_COUNTS[startStage as InvasionTournamentStage] ?? 8);
  const tournamentConsistent = $derived.by(() => {
    const ids = pairs
      .slice(0, pairCount)
      .flatMap(pair => [pair.first, pair.second])
      .filter(Boolean);
    return ids.length === pairCount * 2 && new Set(ids).size === pairCount * 2;
  });
  const playerOptions = $derived(tournamentPlayers.map(player => ({ value: player.id, label: player.name })));
  const decidingTournament = $derived(Boolean(decideTarget?.round.type.startsWith('tournament_')));

  // A stage leaves only when all of its duels are finished and decided; the button and the server both check.
  const currentStageRounds = $derived((bracket?.rounds ?? []).filter(round => round.stage === bracket?.stage));
  const advanceReady = $derived(
    currentStageRounds.length > 0 && currentStageRounds.every(round => round.status === 'finished' && round.winner_player_id),
  );
  const nextStage = $derived(
    bracket
      ? ((INVASION_TOURNAMENT_STAGES[INVASION_TOURNAMENT_STAGES.indexOf(bracket.stage) + 1] ?? null) as InvasionTournamentStage | null)
      : null,
  );

  function openAdvance() {
    if (!advanceReady || advancing) return;
    if (nextStage === 'final') {
      advanceThread = true;
      advanceOpen = true;
      return;
    }
    void advance();
  }

  async function advance(thread?: boolean) {
    if (advancing) return;
    advancing = true;
    try {
      const { advance: result } = await api.invasion.advanceTournament(guildId, thread);
      advanceOpen = false;
      if (result.next) {
        const label = STAGE_LABELS[result.next];
        toast('success', `${label} opened`, `${result.round_ids.length} ${result.round_ids.length === 1 ? 'duel' : 'duels'} are now live.`);
      } else {
        toast('success', 'Tournament finished', `${result.winner_name ?? 'No winner'} takes the title.`);
      }
      await load();
      if (openId) await loadBracket(openId);
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      advancing = false;
    }
  }

  // Results the bracket is still waiting for: a finished duel nobody won yet needs a moderator's decision.
  const undecided = $derived(
    (bracket?.rounds ?? []).filter(round => round.status === 'finished' && !round.winner_player_id).sort((a, b) => a.number - b.number),
  );

  async function load() {
    const current = ++request;
    loading = true;
    try {
      const result = await api.invasion.tournaments(guildId, {
        page,
        limit,
        status: (statusFilter.value || undefined) as InvasionTournamentStatus | undefined,
        stage: (stageFilter.value || undefined) as InvasionTournamentStage | undefined,
      });
      if (current !== request) return;
      tournaments = result.tournaments;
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
    void [guildId, page, limit, statusFilter.value, stageFilter.value];
    untrack(() => void load());
  });

  async function loadBracket(id: string) {
    const current = ++bracketRequest;
    bracketLoading = true;
    try {
      const result = await api.invasion.tournamentBracket(guildId, id);
      if (current !== bracketRequest) return;
      bracket = result.tournament;
      view = 'preview';
    } catch (e: any) {
      if (current !== bracketRequest) return;
      toast('error', e.message);
    } finally {
      if (current === bracketRequest) bracketLoading = false;
    }
  }

  // The open bracket follows the address, so a reload, Back or a pasted link lands on the same row.
  $effect(() => {
    const id = openParam.value;
    untrack(() => {
      if (id === lastOpen) return;
      lastOpen = id;
      bracketRequest++;
      bracket = null;
      if (id) void loadBracket(id);
    });
  });

  function toggle(row: InvasionTournamentRow) {
    router.setQuery({ open: openId === row.id ? null : row.id });
  }

  function clearFilters() {
    router.setQuery({ tstatus: null, tstage: null, tpage: null, open: null });
  }

  async function openTournament() {
    startStage = 'round_of_16';
    finalThread = false;
    pairs = Array.from({ length: 8 }, () => ({ first: '', second: '' }));
    startOpen = true;
    try {
      const result = await api.invasion.players(guildId, { page: 1, limit: 100, type: 'user' });
      tournamentPlayers = result.players;
    } catch (e: any) {
      toast('error', e.message);
    }
  }

  // Changing the starting stage changes how many duels the event opens, so the form grows or shrinks while
  // keeping whatever the moderator already picked in the earlier pairs.
  function resizePairs(count: number) {
    pairs = Array.from({ length: count }, (_, index) => pairs[index] ?? { first: '', second: '' });
  }

  async function startTournament() {
    if (!tournamentConsistent) return;
    startingTournament = true;
    try {
      const { id } = await api.invasion.startTournament(
        guildId,
        startStage as InvasionTournamentStage,
        pairs,
        startStage === 'final' ? finalThread : undefined,
      );
      startOpen = false;
      pairs = Array.from({ length: pairCount }, () => ({ first: '', second: '' }));
      const stage = STAGE_LABELS[startStage as InvasionTournamentStage];
      toast('success', 'Tournament started', `The ${stage} opened with ${pairCount} ${pairCount === 1 ? 'duel' : 'duels'}.`);
      await load();
      router.setQuery({ open: id, tpage: null });
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      startingTournament = false;
    }
  }

  async function openDecide(round: Pick<InvasionTournamentRound, 'id' | 'number'>) {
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
      if (openId) await loadBracket(openId);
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
</script>

<div class="space-y-5">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <p class="text-xs text-zinc-500">
      {#if loaded}
        {total} {total === 1 ? 'tournament' : 'tournaments'}{filtering ? ' match' : ''}
      {:else}&nbsp;{/if}
    </p>
    {#if isAdmin}
      <Button variant="primary" size="sm" onclick={openTournament}>Start tournament</Button>
    {/if}
  </div>

  <div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]">
    <div class="min-w-0 lg:col-start-2 lg:row-start-1">
      {#if !loaded}
        <TournamentTableSkeleton />
      {:else}
        <Card flush>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                  <th class="{th} w-16">#</th>
                  <th class={th}>Event</th>
                  <th class="{th} w-32">Stage</th>
                  <th class="{th} w-28">Status</th>
                  <th class="{th} w-20 text-right">Pairs</th>
                  <th class="{th} w-40">Champion</th>
                  <th class="{th} w-48">Started</th>
                  <th class="{th} w-12"></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-800/30">
                {#each tournaments as row, index (row.id)}
                  <tr
                    class="cursor-pointer border-l-2 transition-colors {openId === row.id
                      ? 'border-amber-500/70 bg-amber-500/5'
                      : 'border-transparent hover:bg-zinc-800/30'}"
                    onclick={() => toggle(row)}
                  >
                    <td class="{td} tabular-nums text-zinc-500">#{(page - 1) * limit + index + 1}</td>
                    <td class={td}>
                      <div class="flex items-center gap-2.5">
                        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
                          <Trophy class="h-3.5 w-3.5" />
                        </span>
                        <span class="min-w-0 leading-4">
                          <span class="block truncate text-xs font-semibold text-zinc-100">{STAGE_LABELS[row.start_stage]} bracket</span>
                          <span class="block truncate font-mono text-[10px] text-zinc-600">{row.id.slice(0, 8)}</span>
                        </span>
                      </div>
                    </td>
                    <td class={td}>
                      <Badge tone="neutral">{STAGE_LABELS[row.stage]}</Badge>
                    </td>
                    <td class={td}>
                      <Badge tone={STATUS_TONES[row.status]}>{STATUS_LABELS[row.status]}</Badge>
                    </td>
                    <td class="{td} text-right text-xs tabular-nums text-zinc-400">{row.finished_pairs}/{row.pairs}</td>
                    <td class={td}>
                      {#if row.winner_name}
                        <span class="flex min-w-0 items-center gap-1.5 text-xs font-medium text-amber-300">
                          <Trophy class="h-3.5 w-3.5 shrink-0" />
                          <span class="truncate">{row.winner_name}</span>
                        </span>
                      {:else}
                        <span class="text-xs text-zinc-600">—</span>
                      {/if}
                    </td>
                    <td class="{td} text-xs text-zinc-400">{when(row.created_at)}</td>
                    <td class="{td} w-12 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onclick={event => {
                          event.stopPropagation();
                          toggle(row);
                        }}
                        aria-label={openId === row.id ? 'Hide the bracket' : 'Show the bracket'}
                        aria-expanded={openId === row.id}
                        title={openId === row.id ? 'Hide the bracket' : 'Show the bracket'}
                      >
                        <ChevronDown
                          class="h-4 w-4 transition-transform duration-200 {openId === row.id ? 'rotate-180 text-amber-400' : ''}"
                        />
                      </Button>
                    </td>
                  </tr>
                  {#if openId === row.id}
                    <tr>
                      <td colspan="8" class="p-0">
                        <div class="border-t border-zinc-800/40 bg-zinc-800/10 p-4" transition:slide={{ duration: 220, easing: cubicOut }}>
                          {#if bracketLoading && !bracket}
                            <p class="py-8 text-center text-xs text-zinc-500">Loading the bracket…</p>
                          {:else if bracket}
                            <div class="space-y-3">
                              <div class="flex flex-wrap items-center justify-between gap-2">
                                <Tabs bind:value={view} tabs={VIEW_TABS} />
                                <div class="flex flex-wrap items-center justify-end gap-2">
                                  {#if isAdmin && bracket.status === 'started'}
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      disabled={!advanceReady || advancing}
                                      onclick={openAdvance}
                                      title={advanceReady
                                        ? nextStage === 'final'
                                          ? 'Open the final and choose where it is fought'
                                          : nextStage
                                            ? `Open the ${STAGE_LABELS[nextStage]}`
                                            : 'Crown the champion and close the tournament'
                                        : 'Every duel of this stage must be finished with a winner first'}
                                    >
                                      <Trophy class="h-3.5 w-3.5" />
                                      {advancing
                                        ? 'Advancing…'
                                        : nextStage
                                          ? nextStage === 'final'
                                            ? 'Open the final'
                                            : `Advance to ${STAGE_LABELS[nextStage]}`
                                          : 'Finish tournament'}
                                    </Button>
                                  {/if}
                                  {#if isAdmin && undecided.length}
                                    {#each undecided as round (round.id)}
                                      <Button
                                        variant="soft"
                                        size="sm"
                                        onclick={() => openDecide(round)}
                                        title={`Finalize the result of round #${round.number}`}
                                      >
                                        <Swords class="h-3.5 w-3.5" />
                                        Finalize #{round.number}
                                      </Button>
                                    {/each}
                                  {/if}
                                  {#if view === 'preview'}
                                    <Button
                                      variant="soft"
                                      size="icon"
                                      disabled={exporting}
                                      onclick={exportBracket}
                                      aria-label="Download the bracket"
                                      title="Download the bracket as a PNG"
                                    >
                                      <Download class="h-3.5 w-3.5" />
                                    </Button>
                                  {/if}
                                </div>
                              </div>

                              {#if view === 'rounds'}
                                {#if board.length}
                                  <div class="overflow-x-auto pb-1">
                                    <div class="grid gap-2" style="grid-template-columns: repeat({board.length}, minmax(190px, 1fr));">
                                      {#each board as column (column.stage)}
                                        <div class="flex flex-col rounded-xl bg-zinc-900/50 ring-1 ring-zinc-800/70">
                                          <div class="flex items-center justify-between gap-2 border-b border-zinc-800/70 px-3 py-2">
                                            <span class="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                              {column.label}
                                            </span>
                                            <span
                                              class="shrink-0 rounded-md bg-zinc-800/70 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400"
                                            >
                                              {column.decided}/{column.expected}
                                            </span>
                                          </div>

                                          <div class="flex flex-1 flex-col gap-1.5 p-2">
                                            {#each column.rounds as round (round.id)}
                                              <button
                                                type="button"
                                                class="group w-full cursor-pointer rounded-lg bg-zinc-800/40 px-2.5 py-2 text-left outline-none ring-1 ring-transparent transition-colors hover:bg-zinc-800/80 hover:ring-zinc-700/70 focus-visible:ring-blue-500/50"
                                                onclick={() => openRound(round)}
                                                title={`Open round #${round.number} on the Rounds tab`}
                                              >
                                                <span class="flex items-center justify-between gap-2">
                                                  <span class="font-mono text-[10px] text-zinc-500">#{round.number}</span>
                                                  <span
                                                    class="inline-flex items-center gap-1 text-[10px] font-medium {round.status ===
                                                    'finished'
                                                      ? 'text-zinc-500'
                                                      : 'text-blue-400'}"
                                                  >
                                                    <span
                                                      class="h-1.5 w-1.5 rounded-full {round.status === 'finished'
                                                        ? 'bg-zinc-600'
                                                        : 'bg-blue-400'}"
                                                    ></span>
                                                    {round.status === 'finished' ? 'Finished' : 'Live'}
                                                  </span>
                                                </span>

                                                {#each round.players.slice(0, 2) as player (player.player_id)}
                                                  <span
                                                    class="mt-1 block truncate text-[11px] {player.player_id === round.winner_player_id
                                                      ? 'font-semibold text-emerald-400'
                                                      : 'text-zinc-400'}"
                                                  >
                                                    {player.name}
                                                  </span>
                                                {/each}
                                                {#if round.players.length < 2}
                                                  <span class="mt-1 block text-[11px] text-zinc-600">TBD</span>
                                                {/if}
                                              </button>
                                            {/each}

                                            {#each Array(column.placeholders) as _, index (index)}
                                              <div
                                                class="flex flex-1 items-center justify-center rounded-lg border border-dashed border-zinc-800 py-2 text-[10px] font-medium uppercase tracking-wider text-zinc-600"
                                              >
                                                TBD
                                              </div>
                                            {/each}
                                          </div>
                                        </div>
                                      {/each}
                                    </div>
                                  </div>
                                {:else}
                                  <p class="py-8 text-center text-xs text-zinc-500">This event has no duels yet.</p>
                                {/if}
                              {:else}
                                <div class="overflow-x-auto">
                                  <TournamentBracket bind:this={bracketView} tournament={bracket} class="min-w-[880px]" />
                                </div>
                              {/if}
                            </div>
                          {:else}
                            <p class="py-8 text-center text-xs text-zinc-500">That tournament has no bracket yet.</p>
                          {/if}
                        </div>
                      </td>
                    </tr>
                  {/if}
                {:else}
                  <tr>
                    <td colspan="8" class="px-5 py-12 text-center">
                      <p class="text-sm font-semibold text-zinc-300">{filtering ? 'No tournaments match' : 'No tournaments yet'}</p>
                      <p class="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
                        {filtering
                          ? 'Try another state or stage.'
                          : 'An event can open at the round of 16, the quarterfinals, the semifinals or the final; a moderator advances to the next stage once every duel is decided.'}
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
              onPage={next => router.setQuery({ tpage: next === 1 ? null : String(next), open: null })}
              onLimit={next => router.setQuery({ tlimit: next === 10 ? null : String(next), tpage: null, open: null })}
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
          <span class={label}>Status</span>
          <Select
            bind:value={statusFilter.value}
            options={STATUS_OPTIONS}
            placeholder="All states"
            label="Tournament status"
            class="w-full"
            onchange={() => router.setQuery({ tpage: null, open: null })}
          />
        </div>
        <div>
          <span class={label}>Stage</span>
          <Select
            bind:value={stageFilter.value}
            options={STAGE_OPTIONS}
            placeholder="All stages"
            label="Tournament stage"
            class="w-full"
            onchange={() => router.setQuery({ tpage: null, open: null })}
          />
        </div>
      </div>
    </Card>
  </div>
</div>

<Modal show={startOpen} wide onClose={() => (startOpen = false)}>
  <div class="flex items-start justify-between gap-3">
    <div>
      <p class="font-display text-base font-bold text-zinc-100">Start a tournament</p>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        Pick the stage the event opens at and its pairs. Every later stage opens when a moderator advances, once every duel of the current
        stage is decided.
      </p>
    </div>
    <Button variant="ghost" size="icon" onclick={() => (startOpen = false)} aria-label="Close" title="Close">
      <X class="h-4 w-4" />
    </Button>
  </div>

  <div class="mt-4">
    <span class="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Starting stage</span>
    <Select
      bind:value={startStage}
      options={STAGE_OPTIONS}
      label="Starting stage"
      empty={false}
      class="w-full sm:w-64"
      onchange={() => resizePairs(pairCount)}
    />
  </div>

  {#if startStage === 'final'}
    <div class="mt-4">
      <span class="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Where the final is fought</span>
      <div class="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 {!finalThread
            ? 'bg-blue-500/10 ring-2 ring-blue-500/70'
            : 'bg-zinc-800/30 ring-1 ring-zinc-800/60 hover:bg-zinc-800/60'}"
          onclick={() => (finalThread = false)}
        >
          <MessagesSquare class="h-4 w-4 shrink-0 text-zinc-400" />
          <span class="min-w-0">
            <span class="block text-xs font-semibold text-zinc-100">Invasion channel</span>
            <span class="block text-[11px] leading-relaxed text-zinc-500">The channel everyone already follows.</span>
          </span>
        </button>
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 {finalThread
            ? 'bg-blue-500/10 ring-2 ring-blue-500/70'
            : 'bg-zinc-800/30 ring-1 ring-zinc-800/60 hover:bg-zinc-800/60'}"
          onclick={() => (finalThread = true)}
        >
          <Hash class="h-4 w-4 shrink-0 text-zinc-400" />
          <span class="min-w-0">
            <span class="block text-xs font-semibold text-zinc-100">Own thread</span>
            <span class="block text-[11px] leading-relaxed text-zinc-500">One thread for the last duel, like the rest.</span>
          </span>
        </button>
      </div>
    </div>
  {:else}
    <p class="mt-4 rounded-xl bg-zinc-800/30 px-3 py-2 text-[11px] leading-relaxed text-zinc-500 ring-1 ring-zinc-800/60">
      Every duel of this stage opens a thread of its own, so several pairings can fight at the same time. The final is the one duel that may
      be held in the invasion channel itself.
    </p>
  {/if}

  <div class="mt-4 max-h-[60vh] overflow-y-auto pr-1">
    <div class="grid gap-2 sm:grid-cols-2">
      {#each pairs.slice(0, pairCount) as pair, index (index)}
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
      {tournamentConsistent
        ? `${pairCount * 2} different members are picked.`
        : `Pick ${pairCount * 2} different members to open the bracket.`}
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
        <p class="font-display text-base font-bold text-zinc-100">Finalize round #{decideTarget.round.number}</p>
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
            <Avatar src={fighter.avatar_url} name={fighter.name} id={fighter.user_id} size="sm" neutral />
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

<Modal show={advanceOpen} onClose={() => (advanceOpen = false)}>
  <div class="flex items-start justify-between gap-3">
    <div>
      <p class="font-display text-base font-bold text-zinc-100">Open the final</p>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        Every semifinal is decided. Pick where the last duel is fought; the champion is crowned after it.
      </p>
    </div>
    <Button variant="ghost" size="icon" onclick={() => (advanceOpen = false)} aria-label="Close" title="Close">
      <X class="h-4 w-4" />
    </Button>
  </div>

  <div class="mt-4 grid gap-2 sm:grid-cols-2">
    <button
      type="button"
      class="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 {!advanceThread
        ? 'bg-blue-500/10 ring-2 ring-blue-500/70'
        : 'bg-zinc-800/30 ring-1 ring-zinc-800/60 hover:bg-zinc-800/60'}"
      onclick={() => (advanceThread = false)}
    >
      <MessagesSquare class="h-4 w-4 shrink-0 text-zinc-400" />
      <span class="min-w-0">
        <span class="block text-xs font-semibold text-zinc-100">Invasion channel</span>
        <span class="block text-[11px] leading-relaxed text-zinc-500">Only when the channel is free.</span>
      </span>
    </button>
    <button
      type="button"
      class="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 {advanceThread
        ? 'bg-blue-500/10 ring-2 ring-blue-500/70'
        : 'bg-zinc-800/30 ring-1 ring-zinc-800/60 hover:bg-zinc-800/60'}"
      onclick={() => (advanceThread = true)}
    >
      <Hash class="h-4 w-4 shrink-0 text-zinc-400" />
      <span class="min-w-0">
        <span class="block text-xs font-semibold text-zinc-100">Own thread</span>
        <span class="block text-[11px] leading-relaxed text-zinc-500">Always works, even while the channel is busy.</span>
      </span>
    </button>
  </div>

  <div class="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-zinc-800/60 pt-4">
    <Button variant="ghost" size="sm" onclick={() => (advanceOpen = false)}>Cancel</Button>
    <Button variant="primary" size="sm" disabled={advancing} onclick={() => advance(advanceThread)}>
      {advancing ? 'Opening…' : 'Open the final'}
    </Button>
  </div>
</Modal>
