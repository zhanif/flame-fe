<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Input from '$lib/components/Input.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionConfig, InvasionTournamentReward, InvasionTournamentRewards, InvasionTournamentStage } from '$lib/api/endpoints';
  import { onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { toast } from '$lib/stores/toast.svelte';
  import { Trophy } from '@lucide/svelte';
  import { untrack } from 'svelte';

  // What each tournament stage pays its winner and its loser. The API refuses a table where a stage's
  // loser is not below its winner, or a winner is not below the next stage's loser: a higher stage must
  // always be worth more than the one before it, win or lose.
  let {
    guildId,
    config,
    isAdmin,
    onSaved,
  }: {
    guildId: string;
    config: InvasionConfig;
    isAdmin: boolean;
    onSaved: (config: InvasionConfig) => void;
  } = $props();

  const STAGES: { id: InvasionTournamentStage; label: string }[] = [
    { id: 'round_of_16', label: 'Round of 16' },
    { id: 'quarterfinals', label: 'Quarterfinals' },
    { id: 'semifinals', label: 'Semifinals' },
    { id: 'final', label: 'Final' },
  ];

  type Draft = Record<InvasionTournamentStage, { win: string; lose: string }>;
  const FIELDS = ['win', 'lose'] as const;

  const draftOf = (rewards: InvasionTournamentRewards): Draft =>
    Object.fromEntries(
      STAGES.map(stage => [stage.id, { win: String(rewards[stage.id]?.win ?? 0), lose: String(rewards[stage.id]?.lose ?? 0) }]),
    ) as Draft;

  let draft = $state<Draft>(untrack(() => draftOf(config.tournament_rewards)));
  let saving = $state(false);

  let error = $derived.by(() => {
    const values = STAGES.map(stage => ({ label: stage.label, win: Number(draft[stage.id].win), lose: Number(draft[stage.id].lose) }));
    for (let index = 0; index < values.length; index += 1) {
      const { label, win, lose } = values[index];
      if (!Number.isInteger(win) || !Number.isInteger(lose) || win < 0 || lose < 0) return 'Rewards must be whole numbers of 0 or more.';
      if (lose >= win) return `${label}: the winner must earn more than the loser.`;
      const next = values[index + 1];
      if (next && win >= next.lose) return `${label}: the winner must earn less than the ${next.label} loser.`;
    }
    return null;
  });

  async function save() {
    if (error) return;
    saving = true;
    try {
      const rewards = Object.fromEntries(
        STAGES.map(stage => [
          stage.id,
          { win: Number(draft[stage.id].win), lose: Number(draft[stage.id].lose) } satisfies InvasionTournamentReward,
        ]),
      ) as InvasionTournamentRewards;
      const next = await api.invasion.saveConfig(guildId, { tournament_rewards: rewards });
      onSaved(next);
      draft = draftOf(next.tournament_rewards);
      toast('success', 'Tournament rewards saved');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }
</script>

<Card>
  <div class="flex items-start justify-between gap-3">
    <SectionTitle icon={Trophy} title="Tournament rewards" />
    {#if isAdmin}
      <Button variant="primary" size="sm" onclick={save} disabled={saving || Boolean(error)}>
        {saving ? 'Saving…' : 'Save'}
      </Button>
    {/if}
  </div>
  <p class="mt-3 text-xs leading-relaxed text-zinc-500">
    What a tournament stage pays each fighter when it ends. A higher stage always pays more than the one before it, whether the fighter wins
    or loses. Rewards are credited at settlement.
  </p>

  <div class="mt-4 overflow-x-auto rounded-xl ring-1 ring-zinc-800/60">
    <table class="w-full text-sm">
      <thead>
        <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
          <th class="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Stage</th>
          <th class="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Winner</th>
          <th class="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Loser</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-zinc-800/30">
        {#each STAGES as stage (stage.id)}
          <tr>
            <td class="px-3 py-2 text-sm text-zinc-200">{stage.label}</td>
            {#each FIELDS as field (field)}
              <td class="px-3 py-2">
                <Input
                  bind:value={draft[stage.id][field]}
                  inputmode="numeric"
                  maxlength={10}
                  aria-label={`${stage.label} ${field} reward`}
                  disabled={!isAdmin || saving}
                  oninput={restrictTo(onlyDigits, value => (draft[stage.id][field] = value))}
                  class="w-32 text-right"
                />
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  {#if error}
    <p class="mt-3 text-xs text-red-400">{error}</p>
  {:else}
    <p class="mt-3 text-[11px] text-zinc-600">
      Order: R16 loser &lt; R16 winner &lt; QF loser &lt; QF winner &lt; SF loser &lt; SF winner &lt; Final loser &lt; Final winner.
    </p>
  {/if}
</Card>
