<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import ChannelChip from '$lib/components/ChannelChip.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import Input from '$lib/components/Input.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import RoundsTableSkeleton from '$lib/modules/invasion/rounds/RoundsTableSkeleton.svelte';
  import { api } from '$lib/api/endpoints';
  import type {
    InvasionRound,
    InvasionRoundMvpCalculation,
    InvasionRoundPlayerStatus,
    InvasionRoundRoster,
    InvasionRoundRosterPlayer,
    InvasionRoundStatus,
    InvasionRoundType,
  } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { label, td, th } from '$lib/ui';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { CircleStop, HeartPulse, ScrollText, Search, SlidersHorizontal, Users, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';

  // The rounds of the invasion. A round is held in a channel or thread, has one kind, and is either
  // started or finished; the list is read-only apart from stopping the running round.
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
  const OUTCOME_LABELS: Record<string, string> = { win: 'Won', draw: 'Drew', lose: 'Lost' };

  const pageParam = urlNumber('page', 1);
  const limitParam = urlNumber('limit', 10);
  const typeFilter = urlParam('type');
  const statusFilter = urlParam('status');

  const page = $derived(pageParam.value);
  const limit = $derived(limitParam.value);
  const filtering = $derived(Boolean(typeFilter.value || statusFilter.value));

  let rounds = $state<InvasionRound[]>([]);
  let total = $state(0);
  let loaded = $state(false);
  let loading = $state(false);
  let stopTarget = $state<InvasionRound | null>(null);
  let stopping = $state(false);
  // The counter drops any page answer the address has already left.
  let request = 0;

  // One round's fighters open at a time, under its own row. The search is typed freely and applied after a
  // pause, like the player table.
  let rosterId = $state<string | null>(null);
  let roster = $state<InvasionRoundRoster | null>(null);
  let rosterLoading = $state(false);
  let rosterRequest = 0;
  let rosterSearch = $state('');
  let rosterSearchText = $state('');
  let rosterStatus = $state('');
  let committing: ReturnType<typeof setTimeout>;

  let reviveTarget = $state<InvasionRoundRosterPlayer | null>(null);
  let reviving = $state(false);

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

  function clearFilters() {
    router.setQuery({ type: null, status: null, page: null });
  }

  async function stopRound() {
    if (!stopTarget) return;
    stopping = true;
    try {
      const { number } = await api.invasion.stopRound(guildId);
      stopTarget = null;
      toast('success', `Round #${number} stopped`, 'Its channel was told the round is over.');
      await load();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      stopping = false;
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
    rosterId = round.id;
    roster = null;
    rosterSearch = '';
    rosterSearchText = '';
    rosterStatus = '';
    void loadRoster();
  }

  function closeRoster() {
    rosterId = null;
    roster = null;
    rosterRequest++;
  }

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
                  <tr class="transition-colors hover:bg-zinc-800/30">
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
                        <ChannelChip
                          channel={round.channel_name ? { name: round.channel_name, type: round.channel_type ?? 0 } : undefined}
                        />
                      {:else}
                        <span class="text-xs text-zinc-600">Not set</span>
                      {/if}
                    </td>
                    <td class="{td} text-zinc-400">{when(round.created_at)}</td>
                    <td class="{td} w-12 text-right">
                      <div class="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onclick={() => toggleRoster(round)}
                          aria-label="Show the roster of round #{round.number}"
                          aria-expanded={rosterId === round.id}
                          title={rosterId === round.id ? 'Hide the roster' : 'Show the roster'}
                        >
                          <Users class="h-3.5 w-3.5 {rosterId === round.id ? 'text-orange-400' : ''}" />
                        </Button>
                        {#if round.status === 'started'}
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!isAdmin}
                            title={isAdmin ? 'Stop round' : 'Admins only'}
                            aria-label="Stop round #{round.number}"
                            onclick={() => (stopTarget = round)}
                          >
                            <CircleStop class="h-3.5 w-3.5" />
                          </Button>
                        {/if}
                      </div>
                    </td>
                  </tr>
                  {#if rosterId === round.id}
                    <tr>
                      <td colspan="8" class="p-0">
                        <div class="border-t border-zinc-800/40 bg-zinc-800/10 p-5" transition:slide={{ duration: 220, easing: cubicOut }}>
                          <div class="flex flex-wrap items-center justify-between gap-3">
                            <div class="min-w-0">
                              <p class="text-sm font-semibold text-zinc-100">Roster</p>
                              <p class="text-[11px] text-zinc-500">
                                {roster?.total ?? 0}
                                {roster?.total === 1 ? 'fighter' : 'fighters'}{rosterLoading ? ' · loading…' : ''}
                              </p>
                            </div>
                            <Button variant="ghost" size="icon" onclick={closeRoster} aria-label="Close the roster" title="Close">
                              <X class="h-3.5 w-3.5" />
                            </Button>
                          </div>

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
                                    <th class="{th} w-24">Type</th>
                                    <th class="{th} w-16">Level</th>
                                    <th class="{th} w-28 text-right">HP</th>
                                    <th class="{th} w-28 text-right">Mana</th>
                                    <th class="{th} w-32">State</th>
                                    <th class="{th} w-28 text-right">Damage</th>
                                    <th class="{th} w-20 text-right">Effects</th>
                                    <th class="{th} w-12"></th>
                                  </tr>
                                </thead>
                                <tbody class="divide-y divide-zinc-800/30">
                                  {#each roster.players as fighter (fighter.id)}
                                    <tr class="transition-colors hover:bg-zinc-800/30">
                                      <td class={td}>
                                        <div class="flex items-center gap-2.5">
                                          <Avatar src={fighter.avatar_url} name={fighter.name} id={fighter.user_id} size="sm" />
                                          <span class="min-w-0 leading-4">
                                            <span class="block truncate text-xs font-semibold text-zinc-100">{fighter.name}</span>
                                            <span class="block truncate font-mono text-[11px] text-zinc-500">{fighter.user_id}</span>
                                          </span>
                                        </div>
                                      </td>
                                      <td class={td}>
                                        <Badge tone={fighter.type === 'user' ? 'success' : 'neutral'}
                                          >{fighter.type === 'user' ? 'User' : 'System'}</Badge
                                        >
                                      </td>
                                      <td class="{td} tabular-nums text-zinc-300">{fighter.level}</td>
                                      <td class="{td} text-right tabular-nums text-zinc-300"
                                        >{fighter.hp.toLocaleString('en-US')} / {fighter.max_hp.toLocaleString('en-US')}</td
                                      >
                                      <td class="{td} text-right tabular-nums text-zinc-300"
                                        >{fighter.mana.toLocaleString('en-US')} / {fighter.max_mana.toLocaleString('en-US')}</td
                                      >
                                      <td class={td}>
                                        <div class="flex flex-wrap items-center gap-1.5">
                                          <Badge tone={ROSTER_STATUS_TONES[fighter.status]}>{ROSTER_STATUS_LABELS[fighter.status]}</Badge>
                                          {#if fighter.outcome}
                                            <span class="text-[11px] text-zinc-500">{OUTCOME_LABELS[fighter.outcome]}</span>
                                          {/if}
                                        </div>
                                      </td>
                                      <td class="{td} text-right tabular-nums text-zinc-300"
                                        >{fighter.damage_dealt.toLocaleString('en-US')}</td
                                      >
                                      <td class="{td} text-right tabular-nums text-zinc-400">{fighter.effects}</td>
                                      <td class="{td} text-right">
                                        {#if fighter.status === 'dead' && isAdmin}
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onclick={() => (reviveTarget = fighter)}
                                            aria-label="Force resurrect {fighter.name}"
                                            title="Force resurrect"
                                          >
                                            <HeartPulse class="h-3.5 w-3.5 text-emerald-400" />
                                          </Button>
                                        {/if}
                                      </td>
                                    </tr>
                                  {/each}
                                </tbody>
                              </table>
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
        <div>
          <span class={label}>Type</span>
          <Select
            bind:value={typeFilter.value}
            options={TYPE_OPTIONS}
            placeholder="All types"
            label="Round type"
            class="w-full"
            onchange={() => (pageParam.value = 1)}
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
            onchange={() => (pageParam.value = 1)}
          />
        </div>
      </div>
    </Card>
  </div>
</div>

<ConfirmModal
  show={Boolean(stopTarget)}
  title="Stop round #{stopTarget?.number}?"
  confirmLabel="Stop round"
  busyLabel="Stopping…"
  busy={stopping}
  onConfirm={stopRound}
  onClose={() => (stopTarget = null)}
>
  <p>
    The round is marked finished and its channel is told the round is over. Nobody can take a turn in it afterwards; starting a new round is
    a separate step.
  </p>
</ConfirmModal>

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
