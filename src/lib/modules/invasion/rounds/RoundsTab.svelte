<script lang="ts">
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import ChannelChip from '$lib/components/ChannelChip.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import RoundsTableSkeleton from '$lib/modules/invasion/rounds/RoundsTableSkeleton.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionRound, InvasionRoundMvpCalculation, InvasionRoundStatus, InvasionRoundType } from '$lib/api/endpoints';
  import { router } from '$lib/stores/router.svelte';
  import { toast } from '$lib/stores/toast.svelte';
  import { label, td, th } from '$lib/ui';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { CircleStop, ScrollText, SlidersHorizontal, X } from '@lucide/svelte';
  import { untrack } from 'svelte';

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
                    </td>
                  </tr>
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
