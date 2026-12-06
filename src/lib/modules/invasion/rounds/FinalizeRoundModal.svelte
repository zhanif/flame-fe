<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionRoundRoster, InvasionRoundType } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import { Flag, X } from '@lucide/svelte';
  import { untrack } from 'svelte';

  // Finalizing a round picks its outcome in the same step: a winner for a duel, a draw for a versus, or the boss
  // losing to the players for a raid, mission or training. The round itself is finished by the same call.
  let {
    guildId,
    round = null,
    onClose,
    onDone,
  }: {
    guildId: string;
    round: { id: string; number: number; type: InvasionRoundType } | null;
    onClose: () => void;
    onDone?: () => void | Promise<void>;
  } = $props();

  let roster = $state<InvasionRoundRoster | null>(null);
  let winner = $state<string | null>(null);
  let draw = $state(false);
  let loading = $state(false);
  let saving = $state(false);
  let request = 0;

  const isAlternating = (type: InvasionRoundType) => type === 'versus' || type.startsWith('tournament_');
  const alternating = $derived(round ? isAlternating(round.type) : false);
  const fighters = $derived(roster?.players ?? []);
  const canFinalize = $derived(round ? !alternating || draw || Boolean(winner) : false);

  $effect(() => {
    const target = round;
    if (!target) return;
    untrack(() => {
      request++;
      roster = null;
      winner = null;
      draw = false;
      void loadRoster(target);
    });
  });

  async function loadRoster(target: { id: string; number: number; type: InvasionRoundType }) {
    const current = ++request;
    loading = true;
    try {
      const result = await api.invasion.roundRoster(guildId, target.id, {});
      if (current !== request) return;
      roster = result;
    } catch (e: any) {
      if (current !== request) return;
      toast('error', e.message);
      onClose();
    } finally {
      if (current === request) loading = false;
    }
  }

  async function submit() {
    if (!round || !canFinalize) return;
    const target = round;
    const picked = alternating && !draw ? winner : null;
    saving = true;
    try {
      const { number } = await api.invasion.finalizeRound(guildId, target.id, picked);
      toast('success', `Round #${number} finalized`, 'Its channel was told the round is over and the rewards were paid.');
      onClose();
      await onDone?.();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }
</script>

<Modal show={Boolean(round)} {onClose}>
  {#if round}
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="font-display text-base font-bold text-zinc-100">Finalize round #{round.number}</p>
        <p class="mt-1 text-xs leading-relaxed text-zinc-500">
          {alternating
            ? 'Pick who won it. Every other fighter is marked as losing, then the round is finished, paid and announced.'
            : 'The boss loses to the players. Everyone still standing wins, then the round is finished, paid and announced.'}
        </p>
      </div>
      <Button variant="ghost" size="icon" onclick={onClose} aria-label="Close" title="Close">
        <X class="h-4 w-4" />
      </Button>
    </div>

    {#if loading && !roster}
      <p class="mt-4 py-6 text-center text-xs text-zinc-500">Loading the fighters…</p>
    {:else if !fighters.length}
      <p class="mt-4 py-6 text-center text-xs text-zinc-500">Nobody joined this round.</p>
    {:else if alternating}
      <div class="mt-4 space-y-2">
        {#each fighters as fighter (fighter.id)}
          {@const selected = !draw && winner === fighter.player_id}
          <button
            type="button"
            class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 disabled:opacity-50 {selected
              ? 'bg-blue-500/10 ring-2 ring-blue-500/70'
              : 'bg-zinc-800/30 ring-1 ring-zinc-800/60 hover:bg-zinc-800/60'}"
            disabled={saving}
            onclick={() => {
              winner = fighter.player_id;
              draw = false;
            }}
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
            {#if selected}
              <Badge tone="success">Winner</Badge>
            {/if}
          </button>
        {/each}

        {#if round.type === 'versus'}
          <button
            type="button"
            class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 disabled:opacity-50 {draw
              ? 'bg-blue-500/10 ring-2 ring-blue-500/70'
              : 'bg-zinc-800/30 ring-1 ring-zinc-800/60 hover:bg-zinc-800/60'}"
            disabled={saving}
            onclick={() => {
              draw = true;
              winner = null;
            }}
          >
            <span class="min-w-0">
              <span class="block text-xs font-semibold text-zinc-100">Draw</span>
              <span class="block text-[11px] text-zinc-500">Nobody wins; both fighters are marked as a draw.</span>
            </span>
            {#if draw}
              <Badge tone="neutral">Draw</Badge>
            {/if}
          </button>
        {/if}
      </div>
    {:else}
      <div class="mt-4 space-y-2">
        {#each fighters as fighter (fighter.id)}
          {@const wins = fighter.team !== 0 && fighter.status === 'alive'}
          <div class="flex items-center justify-between gap-3 rounded-xl bg-zinc-800/30 px-3 py-2 ring-1 ring-zinc-800/60">
            <span class="flex min-w-0 items-center gap-2.5">
              <Avatar src={fighter.avatar_url} name={fighter.name} id={fighter.user_id} size="sm" />
              <span class="min-w-0">
                <span class="block truncate text-xs font-semibold text-zinc-100">{fighter.name}</span>
                <span class="block text-[11px] text-zinc-500">{fighter.team === 0 ? 'Boss' : 'Player'}</span>
              </span>
            </span>
            <Badge tone={wins ? 'success' : 'danger'}>{wins ? 'Wins' : 'Loses'}</Badge>
          </div>
        {/each}
      </div>
    {/if}

    <div class="mt-5 flex items-center justify-end gap-2 border-t border-zinc-800/60 pt-4">
      <Button variant="ghost" onclick={onClose}>Cancel</Button>
      <Button disabled={!canFinalize || saving} onclick={submit}>
        <Flag class="h-3.5 w-3.5" />
        {saving ? 'Finalizing…' : 'Finalize round'}
      </Button>
    </div>
  {/if}
</Modal>
