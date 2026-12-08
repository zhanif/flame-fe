<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Input from '$lib/components/Input.svelte';
  import SaveButton from '$lib/components/SaveButton.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import { api } from '$lib/api/endpoints';
  import type {
    InvasionConfig,
    InvasionFatiguePenalty,
    InvasionFatigueTier,
    InvasionPassiveRegen,
    InvasionRegenMode,
    InvasionRegenSide,
    InvasionSystemKind,
  } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import { pageTone } from '$lib/nav';
  import { toneText } from '$lib/ui';
  import { onlyDecimal, onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { Droplet, Flame, Gavel, Heart, HeartPulse, Plus, Shield, Swords, Trash2, Zap } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { untrack } from 'svelte';

  // How strict a round's channel is, what both sides of a fight recover on their own each turn, and what
  // spent stamina costs a fighter. A message that names no item is ordinary chat unless the guild gives it
  // a chance of costing a free hit; recovery is configured for members and each kind of system player.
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

  type SideKey = 'user' | InvasionSystemKind;

  // The form keeps every number as the text in its box, so an empty or half-typed value is not lost while
  // someone edits it.
  interface SideDraft {
    hp_mode: string;
    hp_value: string;
    hp_capped: string;
    mana_mode: string;
    mana_value: string;
    mana_capped: string;
    stamina_value: string;
    stamina_capped: string;
  }

  interface StatField {
    key: 'hp' | 'mana' | 'stamina';
    label: string;
    icon: Component<any>;
    mode: 'hp_mode' | 'mana_mode' | null;
    value: 'hp_value' | 'mana_value' | 'stamina_value';
    capped: 'hp_capped' | 'mana_capped' | 'stamina_capped';
  }

  interface Penalty {
    key: InvasionFatiguePenalty;
    label: string;
    hint: string;
  }

  // The threshold boxes keep their text so a half-typed value is not lost while editing.
  interface TierDraft {
    threshold: string;
    penalties: InvasionFatiguePenalty[];
  }

  const tone = pageTone();

  const SIDE_OPTIONS = [
    { id: 'user', label: 'Members' },
    { id: 'mission', label: 'Mission' },
    { id: 'challenge', label: 'Challenge' },
    { id: 'training', label: 'Training' },
    { id: 'raid', label: 'Raid' },
  ];

  const MODE_OPTIONS: { value: InvasionRegenMode; label: string }[] = [
    { value: 'percent', label: '%' },
    { value: 'flat', label: 'Flat' },
  ];

  const STATS: StatField[] = [
    { key: 'hp', label: 'HP', icon: Heart, mode: 'hp_mode', value: 'hp_value', capped: 'hp_capped' },
    { key: 'mana', label: 'Mana', icon: Droplet, mode: 'mana_mode', value: 'mana_value', capped: 'mana_capped' },
    { key: 'stamina', label: 'Stamina', icon: Zap, mode: null, value: 'stamina_value', capped: 'stamina_capped' },
  ];

  // The six ways a tier can punish a spent fighter: `damage_*` scale the strike, `self_*` turn a share of
  // it back on the attacker.
  const DAMAGE_PENALTIES: Penalty[] = [
    { key: 'damage_trisect', label: '÷3', hint: 'The strike deals a third of its damage' },
    { key: 'damage_halve', label: '÷2', hint: 'The strike deals half of its damage' },
    { key: 'damage_null', label: 'null', hint: 'The strike deals no damage' },
  ];

  const RECOIL_PENALTIES: Penalty[] = [
    { key: 'self_trisect', label: '÷3', hint: 'The attacker takes a third of the strike as recoil' },
    { key: 'self_halve', label: '÷2', hint: 'The attacker takes half of the strike as recoil' },
    { key: 'self_full', label: 'full', hint: 'The attacker takes the strike itself as recoil' },
  ];

  let saving = $state(false);
  let punishChance = $state(untrack(() => String(config.punish_chance)));
  let doubleThreshold = $state(untrack(() => String(config.double_turn_agility_threshold)));
  let doubleChance = $state(untrack(() => String(config.double_turn_chance)));
  let idleChance = $state(untrack(() => String(config.system_control?.idle_chance ?? 0)));
  let breakChance = $state(untrack(() => String(config.system_control?.break_control_chance ?? 25)));
  let breakEffects = $state<('paralyzed' | 'sleep' | 'confuse')[]>(
    untrack(() => [...(config.system_control?.break_control_effects ?? ['paralyzed', 'sleep', 'confuse'])]),
  );
  let shockwaveDamage = $state(untrack(() => String(config.system_control?.shockwaves_damage ?? 25000)));
  let blessingTurns = $state(untrack(() => String(config.raid_protection_duration?.blessing ?? 10)));
  let malevolentTurns = $state(untrack(() => String(config.raid_protection_duration?.malevolent ?? 25)));

  function toggleBreakEffect(effect: 'paralyzed' | 'sleep' | 'confuse') {
    breakEffects = breakEffects.includes(effect) ? breakEffects.filter(e => e !== effect) : [...breakEffects, effect];
  }
  let side = $state<SideKey>('user');
  let draft = $state(untrack(() => draftOf(config.passive_regen)));
  let tiers = $state(untrack(() => tierDrafts(config.fatigue_penalties)));

  const current = $derived(draft[side]);
  const parsed = $derived<InvasionPassiveRegen>({
    user: sideValue(draft.user),
    system: {
      mission: sideValue(draft.mission),
      challenge: sideValue(draft.challenge),
      training: sideValue(draft.training),
      raid: sideValue(draft.raid),
    },
  });
  const parsedTiers = $derived<InvasionFatigueTier[]>(
    tiers
      .map(tier => ({ threshold: thresholdOf(tier), penalties: [...tier.penalties] }))
      .sort((first, second) => first.threshold - second.threshold),
  );
  const dirty = $derived(
    chance() !== config.punish_chance ||
      threshold() !== config.double_turn_agility_threshold ||
      doubleTurnChance() !== config.double_turn_chance ||
      JSON.stringify(parsed) !== JSON.stringify(config.passive_regen) ||
      JSON.stringify(parsedTiers) !== JSON.stringify(config.fatigue_penalties) ||
      raidTurns(blessingTurns) !== (config.raid_protection_duration?.blessing ?? 10) ||
      raidTurns(malevolentTurns) !== (config.raid_protection_duration?.malevolent ?? 25),
  );

  function chance(): number {
    return Math.min(100, Number(punishChance) || 0);
  }

  // The lead is a percent of the enemy's agility; 100 needs no lead, 125 means 25% faster.
  function threshold(): number {
    return Math.min(1000, Math.max(100, Math.round(Number(doubleThreshold) || 0)));
  }

  function doubleTurnChance(): number {
    return Math.min(100, Math.max(0, Math.round(Number(doubleChance) || 0)));
  }

  function raidTurns(text: string): number {
    return Math.min(1000, Math.max(0, Math.round(Number(text) || 0)));
  }

  function modeOf(stat: StatField): InvasionRegenMode {
    return stat.mode ? mode(current[stat.mode]) : 'percent';
  }

  function setMode(stat: StatField, value: InvasionRegenMode) {
    if (stat.mode) current[stat.mode] = value;
  }

  function draftOf(regen: InvasionPassiveRegen): Record<SideKey, SideDraft> {
    return {
      user: sideDraft(regen.user),
      mission: sideDraft(regen.system.mission),
      challenge: sideDraft(regen.system.challenge),
      training: sideDraft(regen.system.training),
      raid: sideDraft(regen.system.raid),
    };
  }

  function sideDraft(value: InvasionRegenSide): SideDraft {
    return {
      hp_mode: value.hp_mode,
      hp_value: String(value.hp_value),
      hp_capped: String(value.hp_capped),
      mana_mode: value.mana_mode,
      mana_value: String(value.mana_value),
      mana_capped: String(value.mana_capped),
      stamina_value: String(value.stamina_value),
      stamina_capped: String(value.stamina_capped),
    };
  }

  function sideValue(value: SideDraft): InvasionRegenSide {
    return {
      hp_mode: mode(value.hp_mode),
      hp_value: amount(value.hp_value),
      hp_capped: amount(value.hp_capped),
      mana_mode: mode(value.mana_mode),
      mana_value: amount(value.mana_value),
      mana_capped: amount(value.mana_capped),
      stamina_value: amount(value.stamina_value),
      stamina_capped: amount(value.stamina_capped),
    };
  }

  function mode(value: string): InvasionRegenMode {
    return value === 'flat' ? 'flat' : 'percent';
  }

  function amount(text: string): number {
    const number = Number(text);
    return text === '' || !Number.isFinite(number) || number < 0 ? 0 : number;
  }

  function tierDrafts(tiers: InvasionFatigueTier[]): TierDraft[] {
    return tiers.map(tier => ({ threshold: String(tier.threshold), penalties: [...tier.penalties] }));
  }

  function thresholdOf(tier: TierDraft): number {
    const number = Number(tier.threshold);
    return Math.min(100, Math.max(0, Math.round(Number.isFinite(number) ? number : 0)));
  }

  function staminaLeft(tier: TierDraft): number {
    return Math.max(0, 100 - thresholdOf(tier));
  }

  function addTier() {
    const last = tiers.reduce((highest, tier) => Math.max(highest, thresholdOf(tier)), 0);
    tiers = [...tiers, { threshold: String(Math.min(100, last + 10 || 60)), penalties: [] }];
  }

  function removeTier(index: number) {
    tiers = tiers.filter((_, position) => position !== index);
  }

  function togglePenalty(tier: TierDraft, penalty: InvasionFatiguePenalty) {
    tier.penalties = tier.penalties.includes(penalty) ? tier.penalties.filter(key => key !== penalty) : [...tier.penalties, penalty];
  }

  async function save() {
    saving = true;
    try {
      const next = await api.invasion.saveConfig(guildId, {
        channel_type: config.channel_type,
        channel_id: config.channel_id,
        active_tag_id: config.active_tag_id,
        player_levelling_mode: config.player_levelling_mode,
        player_level_roles: config.player_level_roles,
        participant_role_id: config.participant_role_id,
        freeze_shop: config.freeze_shop,
        starting_coins: config.starting_coins,
        alias_threshold: config.alias_threshold,
        punish_chance: chance(),
        double_turn_agility_threshold: threshold(),
        double_turn_chance: doubleTurnChance(),
        passive_regen: parsed,
        fatigue_penalties: parsedTiers,
        system_control: {
          idle_chance: Math.min(100, Math.max(0, Number(idleChance) || 0)),
          break_control_chance: Math.min(100, Math.max(0, Number(breakChance) || 0)),
          break_control_effects: breakEffects,
          shockwaves_damage: Math.max(0, Number(shockwaveDamage) || 0),
        },
        raid_protection_duration: {
          blessing: raidTurns(blessingTurns),
          malevolent: raidTurns(malevolentTurns),
        },
      });
      punishChance = String(next.punish_chance);
      doubleThreshold = String(next.double_turn_agility_threshold);
      doubleChance = String(next.double_turn_chance);
      idleChance = String(next.system_control?.idle_chance ?? 0);
      breakChance = String(next.system_control?.break_control_chance ?? 25);
      breakEffects = [...(next.system_control?.break_control_effects ?? ['paralyzed', 'sleep', 'confuse'])];
      shockwaveDamage = String(next.system_control?.shockwaves_damage ?? 25000);
      blessingTurns = String(next.raid_protection_duration?.blessing ?? 10);
      malevolentTurns = String(next.raid_protection_duration?.malevolent ?? 25);
      draft = draftOf(next.passive_regen);
      tiers = tierDrafts(next.fatigue_penalties);
      onSaved(next);
      toast('success', 'Settings saved');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }
</script>

{#snippet statField(stat: StatField)}
  <div class="flex flex-col rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
    <div class="flex items-center justify-between gap-2">
      <span class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
        <stat.icon class="h-3.5 w-3.5 {toneText[tone()]}" />{stat.label}
      </span>
      {#if stat.mode}
        <div
          class="inline-flex items-center gap-0.5 rounded-md bg-zinc-800/60 p-0.5"
          role="radiogroup"
          aria-label="{stat.label} recovery mode"
          title="Recover a share of the maximum, or a flat amount"
        >
          {#each MODE_OPTIONS as option (option.value)}
            <button
              type="button"
              role="radio"
              aria-checked={modeOf(stat) === option.value}
              disabled={!isAdmin}
              onclick={() => setMode(stat, option.value)}
              class="h-5 rounded px-1.5 text-[10px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed {modeOf(
                stat,
              ) === option.value
                ? 'bg-blue-500/25 text-blue-100'
                : 'text-zinc-500 hover:text-zinc-300'}"
            >
              {option.label}
            </button>
          {/each}
        </div>
      {:else}
        <span class="text-[10px] font-semibold text-zinc-500" title="Stamina recovers a share of its 100-point cap">%</span>
      {/if}
    </div>

    <div class="mt-2.5 flex items-center gap-2">
      <Input
        bind:value={current[stat.value]}
        inputmode="decimal"
        maxlength={12}
        placeholder="0"
        oninput={restrictTo(onlyDecimal, value => (current[stat.value] = value))}
        aria-label="{stat.label} recovered per turn"
        disabled={!isAdmin}
        class="h-10 text-base font-semibold"
      />
      <span class="w-6 shrink-0 text-xs font-medium text-zinc-500">{modeOf(stat) === 'flat' ? 'pts' : '%'}</span>
    </div>

    <div class="mt-2 flex items-center justify-between gap-2 border-t border-zinc-800/50 pt-2">
      <span
        class="text-[10px] font-semibold uppercase tracking-wider text-zinc-500"
        title="A recovery never passes this amount. 0 means no cap.">Cap</span
      >
      <div class="w-20">
        <Input
          bind:value={current[stat.capped]}
          inputmode="numeric"
          maxlength={10}
          placeholder="None"
          oninput={restrictTo(onlyDigits, value => (current[stat.capped] = value))}
          aria-label="{stat.label} recovery cap"
          disabled={!isAdmin}
          class="h-8 text-xs text-right"
        />
      </div>
    </div>
  </div>
{/snippet}

{#snippet penaltyChip(tier: TierDraft, penalty: Penalty)}
  <button
    type="button"
    disabled={!isAdmin}
    aria-pressed={tier.penalties.includes(penalty.key)}
    title={penalty.hint}
    onclick={() => togglePenalty(tier, penalty.key)}
    class="h-6 rounded-md px-2 text-[11px] font-medium ring-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed {tier.penalties.includes(
      penalty.key,
    )
      ? 'bg-amber-500/10 text-amber-300 ring-amber-500/30'
      : 'bg-zinc-900/60 text-zinc-500 ring-zinc-800 hover:text-zinc-300'}"
  >
    {penalty.label}
  </button>
{/snippet}

<Card>
  <SectionTitle icon={Swords} title="Combat" />

  <div class="mt-4 divide-y divide-zinc-800/40">
    <section class="pb-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={Gavel} title="Punishment" />
        <div class="flex items-center gap-2">
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={chance()}
            disabled={!isAdmin}
            aria-label="Punishment chance"
            title="Chance that a message without an item costs a free hit"
            oninput={event => (punishChance = event.currentTarget.value)}
            class="w-44 cursor-pointer accent-orange-500 disabled:cursor-not-allowed sm:w-60"
          />
          <span
            class="inline-flex h-8 w-14 shrink-0 items-center justify-center rounded-lg bg-zinc-800/60 text-xs font-semibold tabular-nums text-zinc-100 ring-1 ring-zinc-700/60"
          >
            {chance()}%
          </span>
        </div>
      </div>
      <p class="mt-1.5 text-xs text-zinc-500">
        Chance a message that names no item costs a free hit. 0 turns it off, 100 punishes every one.
      </p>
    </section>

    <section class="py-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={Zap} title="Double turns" />
      </div>
      <p class="mt-1.5 text-xs text-zinc-500">
        A fighter fast enough to reach the agility lead rolls the chance to act again. The extra action is taken on its next message, and
        the enemy still answers once after it.
      </p>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Agility lead (%)</span>
          <div class="mt-2 flex items-center gap-2">
            <Input
              bind:value={doubleThreshold}
              inputmode="numeric"
              maxlength={4}
              placeholder="125"
              aria-label="Double turn agility lead"
              oninput={restrictTo(onlyDigits, value => (doubleThreshold = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
            <span class="shrink-0 text-xs font-medium text-zinc-500">% of the enemy</span>
          </div>
          <p class="mt-1.5 text-[11px] text-zinc-500">{Math.max(0, threshold() - 100)}% faster than the enemy.</p>
        </div>
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Chance (%)</span>
          <div class="mt-2 flex items-center gap-2">
            <Input
              bind:value={doubleChance}
              inputmode="numeric"
              maxlength={3}
              placeholder="25"
              aria-label="Double turn chance"
              oninput={restrictTo(onlyDigits, value => (doubleChance = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
            <span class="shrink-0 text-xs font-medium text-zinc-500">roll</span>
          </div>
          <p class="mt-1.5 text-[11px] text-zinc-500">0 turns it off, 100 grants it every time.</p>
        </div>
      </div>
    </section>

    <section class="py-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={HeartPulse} title="Passive regeneration" />
        <SegmentedControl bind:value={side} options={SIDE_OPTIONS} label="Recovery side" />
      </div>
      <p class="mt-1.5 text-xs text-zinc-500">What a fighter recovers at the end of every turn.</p>

      <div class="mt-4 grid gap-3 sm:grid-cols-3">
        {#each STATS as stat (stat.key)}
          {@render statField(stat)}
        {/each}
      </div>
    </section>

    <section class="pt-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={Flame} title="Fatigue penalties" />
        <Button variant="soft" size="sm" onclick={addTier} disabled={!isAdmin}>
          <Plus class="h-3.5 w-3.5" />Add tier
        </Button>
      </div>
      <p class="mt-1.5 text-xs text-zinc-500">
        Using an item spends stamina. The highest tier a fighter reaches decides what its strikes cost.
      </p>

      {#if !tiers.length}
        <div class="mt-4 rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-xs text-zinc-500">
          No tiers. A tired fighter still strikes at full strength.
        </div>
      {:else}
        <div class="mt-4">
          <div class="relative mx-1 h-1.5 rounded-full bg-zinc-800">
            {#each parsedTiers as tier, index (index)}
              <span
                class="absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400"
                style="left: {Math.min(99, Math.max(1, tier.threshold))}%"
              ></span>
            {/each}
          </div>
          <div class="mt-1.5 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-600">
            <span>Fresh</span><span>Spent</span>
          </div>
        </div>

        <div class="mt-3 space-y-2">
          {#each tiers as tier, index (index)}
            <div class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-zinc-950/40 px-3 py-2.5 ring-1 ring-zinc-800/60">
              <div class="flex items-center gap-2">
                <div class="w-14">
                  <Input
                    bind:value={tier.threshold}
                    inputmode="numeric"
                    maxlength={3}
                    placeholder="60"
                    aria-label="Fatigue threshold"
                    disabled={!isAdmin}
                    oninput={restrictTo(onlyDigits, value => (tier.threshold = value))}
                    class="h-8 text-center text-sm font-semibold"
                  />
                </div>
                <div class="leading-tight">
                  <span class="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Fatigue</span>
                  <span class="block text-[11px] text-zinc-400">{staminaLeft(tier)} stamina left</span>
                </div>
              </div>

              <span class="hidden h-6 w-px bg-zinc-800 sm:block"></span>

              <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <div class="flex items-center gap-1">
                  <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Damage</span>
                  {#each DAMAGE_PENALTIES as penalty (penalty.key)}
                    {@render penaltyChip(tier, penalty)}
                  {/each}
                </div>
                <div class="flex items-center gap-1">
                  <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Recoil</span>
                  {#each RECOIL_PENALTIES as penalty (penalty.key)}
                    {@render penaltyChip(tier, penalty)}
                  {/each}
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onclick={() => removeTier(index)}
                disabled={!isAdmin}
                aria-label="Remove tier"
                class="ml-auto shrink-0"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </Button>
            </div>
          {/each}
        </div>
      {/if}
    </section>

    <section class="py-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={Zap} title="System control" />
      </div>
      <p class="mt-1.5 text-xs text-zinc-500">
        Chance for system fighters to hesitate (idle) or break free from control effects with a true-damage shockwave (blocked by Ethereal).
      </p>
      <div class="mt-4 grid gap-3 sm:grid-cols-3">
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Idle chance (%)</span>
          <div class="mt-2">
            <Input
              bind:value={idleChance}
              inputmode="numeric"
              maxlength={3}
              placeholder="10"
              oninput={restrictTo(onlyDigits, value => (idleChance = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Break control (%)</span>
          <div class="mt-2">
            <Input
              bind:value={breakChance}
              inputmode="numeric"
              maxlength={3}
              placeholder="25"
              oninput={restrictTo(onlyDigits, value => (breakChance = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Shockwave damage</span>
          <div class="mt-2">
            <Input
              bind:value={shockwaveDamage}
              inputmode="numeric"
              maxlength={8}
              placeholder="25000"
              oninput={restrictTo(onlyDigits, value => (shockwaveDamage = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Breakable effects:</span>
        {#each ['paralyzed', 'sleep', 'confuse'] as const as effect (effect)}
          <button
            type="button"
            disabled={!isAdmin}
            onclick={() => toggleBreakEffect(effect)}
            class="rounded-lg px-2.5 py-1 text-xs font-medium ring-1 transition-colors {breakEffects.includes(effect)
              ? 'bg-amber-500/15 text-amber-300 ring-amber-500/40'
              : 'bg-zinc-900/60 text-zinc-400 ring-zinc-800 hover:text-zinc-200'}"
          >
            {effect}
          </button>
        {/each}
      </div>
    </section>

    <section class="py-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={Zap} title="System control" />
      </div>
      <p class="mt-1.5 text-xs text-zinc-500">
        Chance for system fighters to hesitate (idle) or break free from control effects with a true-damage shockwave (blocked by Ethereal).
      </p>
      <div class="mt-4 grid gap-3 sm:grid-cols-3">
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Idle chance (%)</span>
          <div class="mt-2">
            <Input
              bind:value={idleChance}
              inputmode="numeric"
              maxlength={3}
              placeholder="10"
              oninput={restrictTo(onlyDigits, value => (idleChance = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Break control (%)</span>
          <div class="mt-2">
            <Input
              bind:value={breakChance}
              inputmode="numeric"
              maxlength={3}
              placeholder="25"
              oninput={restrictTo(onlyDigits, value => (breakChance = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Shockwave damage</span>
          <div class="mt-2">
            <Input
              bind:value={shockwaveDamage}
              inputmode="numeric"
              maxlength={8}
              placeholder="25000"
              oninput={restrictTo(onlyDigits, value => (shockwaveDamage = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Breakable effects:</span>
        {#each ['paralyzed', 'sleep', 'confuse'] as const as effect (effect)}
          <button
            type="button"
            disabled={!isAdmin}
            onclick={() => toggleBreakEffect(effect)}
            class="rounded-lg px-2.5 py-1 text-xs font-medium ring-1 transition-colors {breakEffects.includes(effect)
              ? 'bg-amber-500/15 text-amber-300 ring-amber-500/40'
              : 'bg-zinc-900/60 text-zinc-400 ring-zinc-800 hover:text-zinc-200'}"
          >
            {effect}
          </button>
        {/each}
      </div>
    </section>

    <section class="py-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle icon={Shield} title="Raid protection" />
      </div>
      <p class="mt-1.5 text-xs text-zinc-500">
        The auras a raid opens with: a blessing on every member and a malevolent on the boss, each capping the damage one blow can take. 0
        turns one off.
      </p>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Member blessing (turns)</span>
          <div class="mt-2">
            <Input
              bind:value={blessingTurns}
              inputmode="numeric"
              maxlength={4}
              placeholder="10"
              oninput={restrictTo(onlyDigits, value => (blessingTurns = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
        <div class="rounded-xl bg-zinc-950/40 p-3 ring-1 ring-zinc-800/60">
          <span class="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Boss malevolent (turns)</span>
          <div class="mt-2">
            <Input
              bind:value={malevolentTurns}
              inputmode="numeric"
              maxlength={4}
              placeholder="25"
              oninput={restrictTo(onlyDigits, value => (malevolentTurns = value))}
              disabled={!isAdmin}
              class="h-10 text-base font-semibold"
            />
          </div>
        </div>
      </div>
    </section>
  </div>

  <div class="mt-5 flex justify-end border-t border-zinc-800/40 pt-4">
    <SaveButton {saving} disabled={!isAdmin || !dirty} onclick={save} />
  </div>
</Card>
