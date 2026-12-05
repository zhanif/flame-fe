<script lang="ts">
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import Input from '$lib/components/Input.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionSystemRank } from '$lib/api/endpoints';
  import { label } from '$lib/ui';
  import { onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { toast } from '$lib/stores/toast.svelte';
  import { Coins, Pencil, Plus, Trash2, Trophy } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';

  // The guild's own ladder for system players (bosses), like the item rarities: a rank names an opponent
  // tier and caps what a round against it may pay. A mission pays the cap outright. A rank is not a rarity.
  let { guildId, isAdmin }: { guildId: string; isAdmin: boolean } = $props();

  type Draft = { id: string; name: string; level: string; max_coin_rewards: string; isNew: boolean };

  let ranks = $state<InvasionSystemRank[]>([]);
  let loading = $state(true);
  let editing = $state<Draft | null>(null);
  let saving = $state(false);
  let removing = $state<InvasionSystemRank | null>(null);
  let removingBusy = $state(false);

  const draftOf = (rank: InvasionSystemRank): Draft => ({
    id: rank.id,
    name: rank.name,
    level: String(rank.level),
    max_coin_rewards: String(rank.max_coin_rewards),
    isNew: false,
  });

  const valid = $derived(
    Boolean(editing) &&
      Boolean(editing?.name.trim()) &&
      Number(editing?.level) >= 1 &&
      Number(editing?.level) <= 999 &&
      Number(editing?.max_coin_rewards) >= 0,
  );

  async function load() {
    loading = true;
    try {
      ranks = (await api.invasion.systemRanks(guildId)).ranks;
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      loading = false;
    }
  }

  onMount(() => void load());

  function add() {
    const highest = ranks.reduce((max, rank) => Math.max(max, rank.level), 0);
    editing = { id: '', name: '', level: String(highest + 1), max_coin_rewards: '500', isNew: true };
  }

  function edit(rank: InvasionSystemRank) {
    editing = draftOf(rank);
  }

  function cancel() {
    editing = null;
  }

  async function save() {
    if (!editing || !valid) return;
    saving = true;
    try {
      const input = {
        name: editing.name.trim(),
        level: Number(editing.level),
        max_coin_rewards: Number(editing.max_coin_rewards),
      };
      if (editing.isNew) {
        await api.invasion.createSystemRank(guildId, input);
        toast('success', `Added the system rank "${input.name}"`);
      } else {
        await api.invasion.updateSystemRank(guildId, editing.id, input);
        toast('success', `Saved the system rank "${input.name}"`);
      }
      editing = null;
      await load();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }

  async function remove() {
    if (!removing) return;
    removingBusy = true;
    try {
      await api.invasion.removeSystemRank(guildId, removing.id);
      toast('success', `Removed the system rank "${removing.name}"`);
      if (editing?.id === removing.id) editing = null;
      removing = null;
      await load();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      removingBusy = false;
    }
  }
</script>

{#snippet fields()}
  <div class="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
    <label class="block">
      <span class={label}>Name</span>
      <Input bind:value={editing!.name} maxlength={50} placeholder="Rank name" aria-label="Rank name" disabled={saving} />
    </label>
    <label class="block">
      <span class={label}>Level</span>
      <Input
        bind:value={editing!.level}
        inputmode="numeric"
        maxlength={3}
        placeholder="1"
        oninput={restrictTo(onlyDigits, value => (editing!.level = value))}
        aria-label="Rank level"
        disabled={saving}
      />
    </label>
    <label class="block">
      <span class={label}>Reward cap (Coins)</span>
      <Input
        bind:value={editing!.max_coin_rewards}
        inputmode="numeric"
        maxlength={10}
        placeholder="0"
        oninput={restrictTo(onlyDigits, value => (editing!.max_coin_rewards = value))}
        aria-label="Reward cap"
        disabled={saving}
      />
    </label>
  </div>
  <div class="mt-3 flex justify-end gap-2">
    <Button variant="ghost" onclick={cancel} disabled={saving}>Cancel</Button>
    <Button variant="primary" onclick={save} disabled={saving || !valid}>{saving ? 'Saving…' : 'Save'}</Button>
  </div>
{/snippet}

<Card>
  <div class="flex items-start justify-between gap-3">
    <SectionTitle icon={Trophy} title="System ranks" />
    {#if isAdmin && !editing}
      <Button variant="secondary" size="sm" onclick={add}>
        <Plus class="h-3.5 w-3.5" />Add rank
      </Button>
    {/if}
  </div>
  <p class="mt-3 text-xs leading-relaxed text-zinc-500">
    The ladder for the module's own opponents. A boss holds one rank, and a round against it may pay a member at most that rank's cap; a
    mission pays the cap outright, cut by tardiness. This is separate from item rarities.
  </p>

  {#if editing?.isNew}
    <div class="mt-4 rounded-xl bg-zinc-800/20 p-3 ring-1 ring-zinc-800/60">
      {@render fields()}
    </div>
  {/if}

  {#if loading}
    <p class="py-6 text-center text-xs text-zinc-500">Loading the system ranks…</p>
  {:else if !ranks.length}
    <p class="mt-4 py-4 text-center text-xs text-zinc-500">No system ranks yet. Add one to cap what a boss may pay.</p>
  {:else}
    <div class="mt-4 divide-y divide-zinc-800/40">
      {#each ranks as rank (rank.id)}
        <div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 py-3">
            <div class="flex min-w-0 items-center gap-2">
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-800/60 text-zinc-400">
                <Trophy class="h-3.5 w-3.5" />
              </span>
              <span class="truncate text-sm font-medium text-zinc-200">{rank.name}</span>
              <Badge tone="neutral">Level {rank.level}</Badge>
            </div>
            <div class="flex items-center gap-1.5 text-[11px] text-zinc-400 sm:ml-auto" title="The most coins one round may pay">
              <Coins class="h-3.5 w-3.5 text-zinc-500" />
              <span class="tabular-nums text-zinc-300">{rank.max_coin_rewards.toLocaleString('en-US')}</span>
              <span class="text-zinc-600">max coins</span>
            </div>
            {#if isAdmin}
              <div class="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" onclick={() => edit(rank)} aria-label="Edit {rank.name}" title="Edit">
                  <Pencil class="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" onclick={() => (removing = rank)} aria-label="Remove {rank.name}" title="Remove">
                  <Trash2 class="h-3.5 w-3.5" />
                </Button>
              </div>
            {/if}
          </div>
          {#if editing?.id === rank.id}
            <div class="border-t border-zinc-800/50 p-3" transition:slide={{ duration: 220, easing: cubicOut }}>
              {@render fields()}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</Card>

<ConfirmModal
  show={Boolean(removing)}
  title={`Remove the system rank "${removing?.name}"?`}
  confirmLabel="Remove rank"
  busyLabel="Removing…"
  busy={removingBusy}
  onConfirm={remove}
  onClose={() => (removing = null)}
>
  <p>A boss holding this rank must be given another one first; the API refuses the removal while one does.</p>
</ConfirmModal>
