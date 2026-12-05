<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Input from '$lib/components/Input.svelte';
  import RoleSelect from '$lib/components/RoleSelect.svelte';
  import SaveButton from '$lib/components/SaveButton.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import SettingRow from '$lib/components/SettingRow.svelte';
  import { api } from '$lib/api/endpoints';
  import type {
    DiscordRole,
    InvasionConfig,
    InvasionPlayerLevelRole,
    InvasionPlayerLevelStat,
    InvasionPlayerLevellingMode,
  } from '$lib/api/endpoints';
  import { caps } from '$lib/ui';
  import { onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { toast } from '$lib/stores/toast.svelte';
  import { Gauge, Layers, Plus, Trash2 } from '@lucide/svelte';
  import { onMount, untrack } from 'svelte';

  // How a member's level is read (Flame's own levelling, or the guild's rank roles) and, for the schema
  // mode, the roles that grant a level.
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

  const MAX_RANKS = 25;
  const MAX_LEVEL_STATS = 200;

  type LevelStatDraft = {
    level: string;
    hp: string;
    mana: string;
    agility: string;
    attack: string;
    defense: string;
    stamina: string;
    accuracy: string;
  };

  type StatKey = Exclude<keyof LevelStatDraft, 'level'>;

  const LEVEL_STAT_FIELDS: { key: StatKey; label: string; short: string }[] = [
    { key: 'hp', label: 'HP', short: 'HP' },
    { key: 'mana', label: 'Mana', short: 'MP' },
    { key: 'attack', label: 'Attack', short: 'ATK' },
    { key: 'defense', label: 'Defense', short: 'DEF' },
    { key: 'agility', label: 'Agility', short: 'AGI' },
    { key: 'stamina', label: 'Stamina', short: 'STA' },
    { key: 'accuracy', label: 'Accuracy', short: 'ACC' },
  ];

  let roles: DiscordRole[] = $state([]);
  let saving = $state(false);

  let levellingMode = $state<InvasionPlayerLevellingMode>(untrack(() => config.player_levelling_mode));
  let ranks = $state<{ role_id: string; level: string; max_coin_rewards: string }[]>(
    untrack(() =>
      config.player_level_roles.map(rank => ({
        role_id: rank.role_id,
        level: String(rank.level),
        max_coin_rewards: rank.max_coin_rewards === undefined ? '' : String(rank.max_coin_rewards),
      })),
    ),
  );
  let levelStats = $state<LevelStatDraft[]>(untrack(() => config.player_level_stats.map(statDraft)));

  const rankSignature = (list: { role_id: string; level: string | number; max_coin_rewards?: string | number }[]) =>
    JSON.stringify(
      list
        .filter(rank => rank.role_id)
        .map(rank => ({
          role_id: rank.role_id,
          level: Number(rank.level) || 0,
          max_coin_rewards: rank.max_coin_rewards === '' || rank.max_coin_rewards === undefined ? null : Number(rank.max_coin_rewards),
        }))
        .sort((a, b) => a.level - b.level || a.role_id.localeCompare(b.role_id)),
    );

  function statDraft(stat: InvasionPlayerLevelStat): LevelStatDraft {
    return {
      level: String(stat.level),
      hp: String(stat.hp),
      mana: String(stat.mana),
      agility: String(stat.agility),
      attack: String(stat.attack),
      defense: String(stat.defense),
      stamina: String(stat.stamina),
      accuracy: String(stat.accuracy),
    };
  }

  const levelStatSignature = (list: (LevelStatDraft | InvasionPlayerLevelStat)[]) =>
    JSON.stringify(
      list
        .map(stat => ({
          level: Number(stat.level) || 0,
          hp: Number(stat.hp) || 0,
          mana: Number(stat.mana) || 0,
          agility: Number(stat.agility) || 0,
          attack: Number(stat.attack) || 0,
          defense: Number(stat.defense) || 0,
          stamina: Number(stat.stamina) || 0,
          accuracy: Number(stat.accuracy) || 0,
        }))
        .filter(stat => stat.level > 0)
        .sort((a, b) => a.level - b.level),
    );

  const dirty = $derived(
    levellingMode !== config.player_levelling_mode ||
      (levellingMode === 'schema' && rankSignature(ranks) !== rankSignature(config.player_level_roles)) ||
      levelStatSignature(levelStats) !== levelStatSignature(config.player_level_stats),
  );

  onMount(async () => {
    const [roleList] = await Promise.allSettled([api.roles(guildId)]);
    if (roleList.status === 'fulfilled') roles = roleList.value;
  });

  function addRank() {
    ranks = [...ranks, { role_id: '', level: '', max_coin_rewards: '' }];
  }

  function removeRank(index: number) {
    ranks = ranks.filter((_, i) => i !== index);
  }

  function addLevelStat() {
    const highest = levelStats.reduce((max, stat) => Math.max(max, Number(stat.level) || 0), 0);
    levelStats = [
      ...levelStats,
      { level: String(highest + 1), hp: '', mana: '', agility: '', attack: '', defense: '', stamina: '', accuracy: '' },
    ];
  }

  function removeLevelStat(index: number) {
    levelStats = levelStats.filter((_, i) => i !== index);
  }

  async function save() {
    saving = true;
    try {
      const levelRoles: InvasionPlayerLevelRole[] = ranks
        .filter(rank => rank.role_id)
        .map(rank => ({
          role_id: rank.role_id,
          level: Number(rank.level) || 1,
          ...(rank.max_coin_rewards.trim() === '' ? {} : { max_coin_rewards: Number(rank.max_coin_rewards) || 0 }),
        }));
      const stats: InvasionPlayerLevelStat[] = levelStats
        .filter(stat => Number(stat.level) > 0)
        .map(stat => ({
          level: Number(stat.level),
          hp: Number(stat.hp) || 0,
          mana: Number(stat.mana) || 0,
          agility: Number(stat.agility) || 0,
          attack: Number(stat.attack) || 0,
          defense: Number(stat.defense) || 0,
          stamina: Number(stat.stamina) || 0,
          accuracy: Number(stat.accuracy) || 0,
        }));
      const next = await api.invasion.saveConfig(guildId, {
        channel_type: config.channel_type,
        channel_id: config.channel_id,
        active_tag_id: config.active_tag_id,
        player_levelling_mode: levellingMode,
        player_level_roles: levellingMode === 'schema' ? levelRoles : [],
        player_level_stats: stats,
        participant_role_id: config.participant_role_id,
        freeze_transactions: config.freeze_transactions,
        alias_threshold: config.alias_threshold,
        punish_chance: config.punish_chance,
      });
      onSaved(next);
      toast('success', 'Settings saved');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }
</script>

<Card>
  <SectionTitle icon={Gauge} title="Levelling" />

  <div class="mt-4">
    <SettingRow title="Levelling" variant="caption">
      {#snippet hintSnippet()}
        Server schema reads a member's level from the rank roles below. Built in uses Flame's own levelling.
      {/snippet}
      <div class="sm:flex sm:justify-end">
        <SegmentedControl
          bind:value={levellingMode}
          label="Levelling mode"
          options={[
            { id: 'schema', label: 'Server schema', icon: Layers },
            { id: 'built_in', label: 'Built in', icon: Gauge },
          ]}
        />
      </div>
    </SettingRow>
    {#if levellingMode === 'schema'}
      <div class="py-5 first:pt-0 last:pb-0">
        <p class="text-sm font-semibold text-zinc-100">Rank roles</p>
        <p class="mt-1 text-xs leading-relaxed text-zinc-500">
          Each role and the level it grants. A member can hold several ranks at once and counts as the highest one they hold, so two roles
          may share a level. Holding none of them counts as level 1. The cap is the most coins one round may pay a member holding the role;
          leave it empty for no cap.
        </p>
        <div class="space-y-2 mt-2">
          {#each ranks as rank, i (i)}
            <div class="flex items-center gap-2">
              <div class="min-w-0 flex-1">
                <RoleSelect
                  {roles}
                  bind:value={rank.role_id}
                  exclude={ranks
                    .filter((_, j) => j !== i)
                    .map(other => other.role_id)
                    .filter(Boolean)}
                  none="Pick a role"
                  label="Rank role"
                  disabled={!isAdmin}
                />
              </div>
              <div class="w-40 shrink-0">
                <Input
                  bind:value={rank.level}
                  inputmode="numeric"
                  maxlength={3}
                  placeholder="Lv."
                  oninput={restrictTo(onlyDigits, value => (rank.level = value))}
                  aria-label="Rank level"
                  disabled={!isAdmin}
                />
              </div>
              <div class="w-40 shrink-0">
                <Input
                  bind:value={rank.max_coin_rewards}
                  inputmode="numeric"
                  maxlength={10}
                  placeholder="Coin cap"
                  oninput={restrictTo(onlyDigits, value => (rank.max_coin_rewards = value))}
                  aria-label="Reward cap"
                  disabled={!isAdmin}
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                onclick={() => removeRank(i)}
                disabled={!isAdmin}
                aria-label="Remove rank"
                class="shrink-0"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </Button>
            </div>
          {/each}
          {#if isAdmin}
            <Button variant="secondary" size="sm" onclick={addRank} disabled={ranks.length >= MAX_RANKS}>
              <Plus class="h-3.5 w-3.5" />Add rank
            </Button>
          {/if}
        </div>
      </div>
    {/if}

    <div class="py-5 first:pt-0 last:pb-0">
      <p class="text-sm font-semibold text-zinc-100">Level stats</p>
      <p class="mt-1 text-xs leading-relaxed text-zinc-500">
        The battle stats a player has at each level. When a round starts, the member's level picks the matching entry.
      </p>
      {#if !levelStats.length}
        <p class="my-2 text-xs text-zinc-500">No levels yet. Add one to give players their battle stats.</p>
      {:else}
        <div class="mt-3 overflow-x-auto">
          <div class="min-w-[34rem]">
            <div class="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))_2.25rem] items-center gap-1.5">
              <span class="{caps} text-zinc-400">Lv</span>
              {#each LEVEL_STAT_FIELDS as field (field.key)}
                <span class="{caps} text-zinc-400" title={field.label}>{field.short}</span>
              {/each}
              <span></span>
            </div>
            <div class="mt-2 divide-y divide-zinc-800/40">
              {#each levelStats as stat, i (i)}
                <div class="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))_2.25rem] items-center gap-1.5 py-2">
                  <Input
                    bind:value={stat.level}
                    inputmode="numeric"
                    maxlength={3}
                    placeholder="Lv."
                    oninput={restrictTo(onlyDigits, value => (stat.level = value))}
                    aria-label="Level"
                    disabled={!isAdmin}
                  />
                  {#each LEVEL_STAT_FIELDS as field (field.key)}
                    <Input
                      bind:value={stat[field.key]}
                      inputmode="numeric"
                      maxlength={6}
                      placeholder="0"
                      oninput={restrictTo(onlyDigits, value => (stat[field.key] = value))}
                      aria-label="{field.label} at level"
                      disabled={!isAdmin}
                    />
                  {/each}
                  <Button
                    variant="ghost"
                    size="icon"
                    onclick={() => removeLevelStat(i)}
                    disabled={!isAdmin}
                    aria-label="Remove level stats"
                    class="shrink-0"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </Button>
                </div>
              {/each}
            </div>
          </div>
        </div>
      {/if}
      {#if isAdmin}
        <Button variant="secondary" size="sm" onclick={addLevelStat} disabled={levelStats.length >= MAX_LEVEL_STATS}>
          <Plus class="h-3.5 w-3.5" />Add level
        </Button>
      {/if}
    </div>
  </div>

  <div class="mt-5 flex justify-end border-t border-zinc-800/40 pt-4">
    <SaveButton {saving} disabled={!isAdmin || !dirty} onclick={save} />
  </div>
</Card>
