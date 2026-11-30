<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Combobox from '$lib/components/Combobox.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import Input from '$lib/components/Input.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import RadarChart from '$lib/components/RadarChart.svelte';
  import RowMenu, { type RowMenuItem } from '$lib/components/RowMenu.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import PlayersTableSkeleton from '$lib/modules/invasion/players/PlayersTableSkeleton.svelte';
  import { api } from '$lib/api/endpoints';
  import type {
    InvasionConfig,
    InvasionItem,
    InvasionPlayer,
    InvasionPlayerItem,
    InvasionPlayerLevelStat,
    InvasionPlayerStatWeight,
    InvasionPlayerType,
    InvasionSystemKind,
  } from '$lib/api/endpoints';
  import { pageTone } from '$lib/nav';
  import { label, td, th, tile, toneText, type Tone } from '$lib/ui';
  import { onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { toast } from '$lib/stores/toast.svelte';
  import { router } from '$lib/stores/router.svelte';
  import { Backpack, Bot, GitCompareArrows, Info, Pencil, Plus, Search, SlidersHorizontal, Swords, Trash2, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';
  import { titleCase } from '$lib/utils/string';

  // The registered players of the invasion. A member joins with `/invasion register`; the dashboard can
  // only add or edit a system player. The stats panel reads a player's stored level against the guild's
  // level stats, so it is cached: the rank is re-determined when the player joins a round.
  let {
    guildId,
    config,
    isAdmin,
  }: {
    guildId: string;
    config: InvasionConfig | null;
    isAdmin: boolean;
  } = $props();

  const STAT_FIELDS = [
    { key: 'hp', label: 'HP', short: 'HP' },
    { key: 'mana', label: 'Mana', short: 'MP' },
    { key: 'agility', label: 'Agility', short: 'AGI' },
    { key: 'attack', label: 'Attack', short: 'ATK' },
    { key: 'defense', label: 'Defense', short: 'DEF' },
    { key: 'stamina', label: 'Stamina', short: 'STA' },
    { key: 'accuracy', label: 'Accuracy', short: 'ACC' },
  ] as const;

  type StatKey = (typeof STAT_FIELDS)[number]['key'];

  const MAX_LEVEL = 1000;
  const MAX_WEIGHT = 1000;
  const MAX_COMPARE = 5;
  const MAX_GRANT = 99;

  const PLAYER_TYPE_OPTIONS = [
    { value: 'user', label: 'Users' },
    { value: 'system', label: 'System' },
  ];

  // A system player stands in for one of three fights. The tone and the badge are what the table shows,
  // so a boss's kind reads at a glance.
  const KIND_OPTIONS: {
    value: InvasionSystemKind;
    label: string;
    hint: string;
    tone: 'success' | 'warning' | 'info' | 'danger';
    dot: string;
  }[] = [
    { value: 'mission', label: 'Mission', hint: 'A story opponent', tone: 'success', dot: 'bg-emerald-400' },
    { value: 'challenge', label: 'Challenge', hint: 'A harder duel', tone: 'warning', dot: 'bg-amber-400' },
    { value: 'training', label: 'Training', hint: 'A practice fight', tone: 'info', dot: 'bg-sky-400' },
    { value: 'raid', label: 'Raid', hint: 'A guild-wide boss', tone: 'danger', dot: 'bg-red-400' },
  ];

  const kindOf = (player: InvasionPlayer) =>
    KIND_OPTIONS.find(option => option.value === (player.system_kind ?? 'raid')) ?? KIND_OPTIONS[3];

  // The selected player keeps the page tone; the compared ones cycle through a fixed palette so every
  // line on the radar and every value in the comparison keeps the same color.
  const COMPARE_PALETTE: Tone[] = ['sky', 'violet', 'emerald', 'amber', 'fuchsia', 'cyan', 'lime'];

  // Levels can carry very large stats (hundreds of thousands), so the panel shortens them to a readable
  // size while keeping one decimal below a thousand units, and the exact value stays in the tooltip.
  const UNITS = [
    [1_000_000_000, 'B'],
    [1_000_000, 'M'],
    [1_000, 'K'],
  ] as const;

  function shortNumber(value: number): string {
    const rounded = Math.round(value);
    for (const [unit, suffix] of UNITS) {
      if (Math.abs(rounded) < unit) continue;
      const scaled = Math.round((value / unit) * 10) / 10;
      return `${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)}${suffix}`;
    }
    return String(rounded);
  }

  const exactNumber = (value: number) => Math.round(value).toLocaleString('en-US');
  const weightLabel = (weight: number) => `×${Math.round((weight / 100) * 100) / 100}`;

  const defaultWeights = (): Record<StatKey, string> => ({
    hp: '100',
    mana: '100',
    agility: '100',
    attack: '100',
    defense: '100',
    stamina: '100',
    accuracy: '100',
  });

  const tone = pageTone();
  const compareParam = urlParam('compare');
  const inventoryParam = urlParam('inventory');

  let players = $state<InvasionPlayer[]>([]);
  // Kept when the page changes, so the selected and compared players survive pagination.
  let cache = $state<Record<string, InvasionPlayer>>({});
  // The page, its size and the search live in the address, so a reload or a link keeps the same view.
  const pageParam = urlNumber('page', 1);
  const limitParam = urlNumber('limit', 10);
  const qParam = urlParam('q');
  const typeParam = urlParam('type');
  const page = $derived(pageParam.value);
  const limit = $derived(limitParam.value);
  const search = $derived(qParam.value.trim());
  const filtering = $derived(Boolean(qParam.value || typeParam.value));
  let total = $state(0);
  let loaded = $state(false);
  let loading = $state(false);
  // The counter drops any page answer the address has already left (a search resets the page).
  let playersRequest = 0;

  // The search box is typed in freely and written to the address after a pause.
  let searchText = $state(qParam.value);
  let committing: ReturnType<typeof setTimeout>;
  function commitSearch() {
    clearTimeout(committing);
    committing = setTimeout(() => {
      const next = searchText.trim();
      if (qParam.value === next) return;
      router.setQuery({ q: next || null, page: null });
    }, 300);
  }

  // The address is the source of truth: when it changes (a link, Back), the draft follows.
  $effect(() => {
    searchText = qParam.value;
  });

  function clearFilters() {
    searchText = '';
    router.setQuery({ q: null, type: null, page: null });
  }

  let selectedId = $state<string | null>(null);

  let adding = $state(false);
  let formTarget = $state<InvasionPlayer | null>(null);
  let botName = $state('');
  let botLevel = $state('1');
  let botKind = $state<InvasionSystemKind>('raid');
  let botWeights = $state<Record<StatKey, string>>(defaultWeights());
  let saving = $state(false);

  let inventory = $state<InvasionPlayerItem[] | null>(null);
  let inventoryLoading = $state(false);
  // The counter drops any answer for an inventory the address has already left.
  let inventoryRequest = 0;

  let catalog = $state<InvasionItem[] | null>(null);
  let catalogLoading = $state(false);
  let showGrant = $state(false);
  let grantItemId = $state('');
  let grantQuantity = $state('1');
  let granting = $state(false);

  const grantValid = $derived(Boolean(grantItemId) && Number(grantQuantity) >= 1 && Number(grantQuantity) <= MAX_GRANT);

  // An inventory holds each item once, so the picker only offers what the player does not already own.
  const grantable = $derived((catalog ?? []).filter(item => !inventory?.some(owned => owned.item_id === item.id)));

  let removeTarget = $state<InvasionPlayer | null>(null);
  let removing = $state(false);

  const botLevelValid = $derived(Number(botLevel) >= 1 && Number(botLevel) <= MAX_LEVEL);
  const botWeightsValid = $derived(
    STAT_FIELDS.every(field => {
      const text = botWeights[field.key];
      return text === '' || (Number(text) >= 0 && Number(text) <= MAX_WEIGHT);
    }),
  );

  async function load() {
    const request = ++playersRequest;
    loading = true;
    try {
      const result = await api.invasion.players(guildId, {
        page,
        limit,
        search: search || undefined,
        type: (typeParam.value || undefined) as InvasionPlayerType | undefined,
      });
      if (request !== playersRequest) return;
      players = result.players;
      total = result.pagination.total;
      for (const player of result.players) cache[player.id] = player;
      loaded = true;
    } catch (e: any) {
      if (request !== playersRequest) return;
      toast('error', e.message);
    } finally {
      if (request === playersRequest) loading = false;
    }
  }

  $effect(() => {
    void [guildId, page, limit, search, typeParam.value];
    untrack(() => void load());
  });

  async function loadInventory() {
    const id = inventoryParam.value;
    const request = ++inventoryRequest;
    showGrant = false;
    inventory = null;
    if (!id) {
      inventoryLoading = false;
      return;
    }
    inventoryLoading = true;
    try {
      const result = await api.invasion.playerItems(guildId, id);
      if (request !== inventoryRequest) return;
      inventory = result.items;
    } catch (e: any) {
      if (request !== inventoryRequest) return;
      toast('error', e.message);
      inventoryParam.value = '';
    } finally {
      if (request === inventoryRequest) inventoryLoading = false;
    }
  }

  $effect(() => {
    void [guildId, inventoryParam.value];
    untrack(() => void loadInventory());
  });

  const selected = $derived(selectedId ? (cache[selectedId] ?? null) : null);

  const inventoryTarget = $derived(
    inventoryParam.value ? (cache[inventoryParam.value] ?? players.find(player => player.id === inventoryParam.value) ?? null) : null,
  );

  // A system player has no levelling of its own: the level an admin typed is what it uses. A member
  // follows the guild's levelling mode.
  const levelOf = (player: InvasionPlayer) =>
    player.type === 'system' || config?.player_levelling_mode !== 'schema' ? player.level : (player.guild_level ?? 1);

  const weightOf = (player: InvasionPlayer, key: StatKey) => player.stat_weight?.[key] ?? 100;

  const levelStatOf = (player: InvasionPlayer): InvasionPlayerLevelStat | null => {
    if (!config?.player_level_stats.length) return null;
    const level = levelOf(player);
    const sorted = [...config.player_level_stats].sort((a, b) => a.level - b.level);
    return sorted.reduce<InvasionPlayerLevelStat | null>((found, entry) => (entry.level <= level ? entry : found), null);
  };

  const statValuesOf = (player: InvasionPlayer) => {
    const stat = levelStatOf(player);
    return STAT_FIELDS.map(field => (stat ? Math.round((stat[field.key] * weightOf(player, field.key)) / 100) : 0));
  };

  // The comparison holds up to `MAX_COMPARE` players picked with the compare icon, kept in the address
  // as a comma-separated list. The selected row, when it is not among them, is the panel's own line.
  const comparedIds = $derived(compareParam.value ? compareParam.value.split(',').filter(Boolean) : []);
  const comparedPlayers = $derived(
    comparedIds
      .map(id => cache[id] ?? players.find(player => player.id === id))
      .filter((player): player is InvasionPlayer => Boolean(player)),
  );

  // What the panel describes: the player whose inventory is open, else the selected row, else the first
  // compared one.
  const subject = $derived(inventoryTarget ?? selected ?? comparedPlayers[0] ?? null);

  const effectiveLevel = $derived(subject ? levelOf(subject) : 0);
  const levelStat = $derived(subject ? levelStatOf(subject) : null);

  const shownStats = $derived.by(() => {
    if (!subject || !levelStat) return [];
    return STAT_FIELDS.map(field => {
      const weight = weightOf(subject, field.key);
      return {
        key: field.key,
        label: field.label,
        weight,
        base: levelStat[field.key],
        value: Math.round((levelStat[field.key] * weight) / 100),
      };
    });
  });
  const comparePalette = $derived(COMPARE_PALETTE.filter(value => value !== tone()));

  function compareTone(id: string): Tone | null {
    const index = comparedIds.indexOf(id);
    if (index < 0) return null;
    return id === selectedId ? tone() : comparePalette[index % comparePalette.length];
  }

  const radarEntries = $derived.by(() => {
    const entries: { player: InvasionPlayer; tone: Tone }[] = [];
    if (subject) entries.push({ player: subject, tone: tone() });
    for (const player of comparedPlayers) {
      if (player.id === subject?.id) continue;
      entries.push({ player, tone: compareTone(player.id) ?? comparePalette[0] });
    }
    return entries;
  });

  const radarLabels = STAT_FIELDS.map(field => field.short);

  // Each axis is scaled against the largest value on it among the players shown and on the page, so a
  // single player still reads as a shape and the pages stay comparable.
  const radarMax = $derived.by(() => {
    const max = STAT_FIELDS.map(() => 1);
    for (const player of [...players, ...radarEntries.map(entry => entry.player)]) {
      statValuesOf(player).forEach((value, i) => {
        if (value > max[i]) max[i] = value;
      });
    }
    return max;
  });

  const radarSeries = $derived(
    radarEntries.map(entry => ({ label: entry.player.name, values: statValuesOf(entry.player), tone: entry.tone })),
  );

  const comparisonRows = $derived.by(() => {
    const entries = radarEntries;
    if (entries.length < 2) return [];
    return STAT_FIELDS.map(field => {
      const raws = entries.map(entry => statValuesOf(entry.player)[STAT_FIELDS.indexOf(field)]);
      const top = Math.max(...raws);
      const leaders = raws.filter(value => value === top).length;
      return {
        label: field.label,
        values: entries.map((entry, i) => ({
          text: shortNumber(raws[i]),
          exact: exactNumber(raws[i]),
          tone: entry.tone,
          best: leaders === 1 && raws[i] === top,
        })),
      };
    });
  });

  const when = (ts: string) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const goTo = (next: number) => (pageParam.value = next);
  const setLimit = (next: number) => {
    limitParam.value = next;
    pageParam.value = 1;
  };

  // The compare icon only adds or removes a row from the comparison set; selecting a row is separate.
  function toggleCompare(player: InvasionPlayer) {
    const ids = comparedIds;
    if (ids.includes(player.id)) {
      compareParam.value = ids.filter(id => id !== player.id).join(',');
      return;
    }
    if (ids.length >= MAX_COMPARE) return;
    cache[player.id] = player;
    compareParam.value = [...ids, player.id].join(',');
  }

  function openAdd() {
    formTarget = null;
    botName = '';
    botLevel = '1';
    botKind = 'raid';
    botWeights = defaultWeights();
    adding = true;
  }

  function openEdit(player: InvasionPlayer) {
    formTarget = player;
    botName = player.name;
    botLevel = String(player.level);
    botKind = player.system_kind ?? 'raid';
    botWeights = {
      hp: String(weightOf(player, 'hp')),
      mana: String(weightOf(player, 'mana')),
      agility: String(weightOf(player, 'agility')),
      attack: String(weightOf(player, 'attack')),
      defense: String(weightOf(player, 'defense')),
      stamina: String(weightOf(player, 'stamina')),
      accuracy: String(weightOf(player, 'accuracy')),
    };
    adding = false;
  }

  function closeForm() {
    adding = false;
    formTarget = null;
  }

  function toggleEdit(player: InvasionPlayer) {
    if (formTarget?.id === player.id) closeForm();
    else openEdit(player);
  }

  async function savePlayer() {
    saving = true;
    const editing = formTarget;
    try {
      const stat_weight: InvasionPlayerStatWeight = {};
      for (const field of STAT_FIELDS) {
        const text = botWeights[field.key];
        stat_weight[field.key] = text === '' ? 100 : Number(text);
      }
      const input = { name: botName.trim(), level: Number(botLevel), stat_weight, system_kind: botKind };
      const saved = editing
        ? await api.invasion.updateSystemPlayer(guildId, editing.id, input)
        : await api.invasion.addSystemPlayer(guildId, input);
      closeForm();
      if (!editing) {
        searchText = '';
        router.setQuery({ q: null, page: null });
      }
      await load();
      selectedId = saved.id;
      toast('success', editing ? `Saved ${saved.name}` : `Added ${saved.name} as a system player`);
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }

  function openInventory(player: InvasionPlayer) {
    cache[player.id] = player;
    inventoryParam.value = player.id;
  }

  function closeInventory() {
    inventoryParam.value = '';
  }

  async function openGrant() {
    if (!inventoryTarget) return;
    grantItemId = '';
    grantQuantity = '1';
    showGrant = true;
    if (catalog) return;
    catalogLoading = true;
    try {
      catalog = await api.invasion.items(guildId);
    } catch (e: any) {
      toast('error', e.message);
      showGrant = false;
    } finally {
      catalogLoading = false;
    }
  }

  async function saveGrant() {
    if (!inventoryTarget) return;
    granting = true;
    const item = catalog?.find(entry => entry.id === grantItemId);
    try {
      const result = await api.invasion.grantPlayerItem(guildId, inventoryTarget.id, {
        item_id: grantItemId,
        quantity: Number(grantQuantity),
      });
      inventory = result.items;
      showGrant = false;
      toast('success', `Added ${grantQuantity} × ${item?.name ?? 'item'} to ${inventoryTarget.name}`);
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      granting = false;
    }
  }

  async function removePlayer() {
    if (!removeTarget) return;
    const player = removeTarget;
    removing = true;
    try {
      await api.invasion.removePlayer(guildId, player.id);
      if (selectedId === player.id) selectedId = null;
      if (formTarget?.id === player.id) closeForm();
      if (inventoryTarget?.id === player.id) closeInventory();
      if (comparedIds.includes(player.id)) compareParam.value = comparedIds.filter(id => id !== player.id).join(',');
      delete cache[player.id];
      removeTarget = null;
      toast('success', `Removed ${player.name}`);
      if (players.length === 1 && page > 1) pageParam.value = page - 1;
      else await load();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      removing = false;
    }
  }

  function rowActions(player: InvasionPlayer): RowMenuItem[] {
    const items: RowMenuItem[] = [];
    if (isAdmin && player.type === 'system') {
      items.push({
        label: formTarget?.id === player.id ? 'Close editor' : 'Edit',
        icon: Pencil,
        onclick: () => toggleEdit(player),
      });
    }
    items.push({
      label: inventoryTarget?.id === player.id ? 'Close inventory' : 'Inventory',
      icon: Backpack,
      onclick: () => (inventoryTarget?.id === player.id ? closeInventory() : openInventory(player)),
    });
    if (isAdmin) items.push({ label: 'Remove', icon: Trash2, danger: true, onclick: () => (removeTarget = player) });
    return items;
  }
</script>

{#snippet playerForm()}
  <div class="flex items-center gap-2">
    <Bot class="h-4 w-4 shrink-0 text-zinc-400" />
    <h3 class="font-display text-sm font-bold text-zinc-100">{formTarget ? 'Edit player' : 'Add player'}</h3>
  </div>
  <p class="mt-1.5 text-xs leading-relaxed text-zinc-500">
    {#if formTarget}
      Changes apply to this opponent only. Its stats come from the level and weights you set.
    {:else}
      An opponent the module controls. Users join with /invasion register.
    {/if}
  </p>

  <div class="mt-4 space-y-4">
    <div>
      <span class={label}>Name</span>
      <Input bind:value={botName} maxlength={100} placeholder="Opponent name" aria-label="System player name" disabled={saving} />
    </div>
    <div>
      <span class={label}>Boss kind</span>
      <div class="mt-1.5 grid gap-2 sm:grid-cols-3">
        {#each KIND_OPTIONS as option (option.value)}
          <button
            type="button"
            onclick={() => (botKind = option.value)}
            disabled={saving}
            aria-pressed={botKind === option.value}
            class="rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 {botKind ===
            option.value
              ? 'border-orange-500/50 bg-orange-500/10'
              : 'border-zinc-800/60 bg-zinc-800/20 hover:border-zinc-700 hover:bg-zinc-800/40'}"
          >
            <span class="flex items-center gap-1.5">
              <span class="h-1.5 w-1.5 shrink-0 rounded-full {option.dot}"></span>
              <span class="text-xs font-semibold text-zinc-100">{option.label}</span>
            </span>
            <span class="mt-0.5 block text-[11px] leading-relaxed text-zinc-500">{option.hint}</span>
          </button>
        {/each}
      </div>
    </div>
    <div class="max-w-[10rem]">
      <span class={label}>Level</span>
      <Input
        bind:value={botLevel}
        inputmode="numeric"
        maxlength={4}
        placeholder="1"
        oninput={restrictTo(onlyDigits, value => (botLevel = value))}
        aria-label="System player level"
        disabled={saving}
      />
      {#if !botLevelValid}
        <p class="mt-1.5 text-[11px] text-red-400">1 to {MAX_LEVEL}, whole numbers only.</p>
      {/if}
    </div>

    <div class="border-t border-zinc-800/40 pt-3">
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-xs font-semibold text-zinc-200">Stat weight</span>
        <span class="text-[11px] text-zinc-500">% of the level's stats</span>
      </div>
      <div class="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {#each STAT_FIELDS as field (field.key)}
          <label class="block">
            <span class="mb-1 block text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500" title={field.label}
              >{field.short}</span
            >
            <Input
              bind:value={botWeights[field.key]}
              inputmode="numeric"
              maxlength={4}
              placeholder="100"
              oninput={restrictTo(onlyDigits, value => (botWeights[field.key] = value))}
              aria-label="{field.label} weight"
              class="text-center"
              disabled={saving}
            />
          </label>
        {/each}
      </div>
      {#if !botWeightsValid}
        <p class="mt-1.5 text-[11px] text-red-400">Each weight is 0 to {MAX_WEIGHT}.</p>
      {/if}
    </div>
  </div>

  <div class="mt-5 flex justify-end gap-2">
    <Button variant="ghost" onclick={closeForm} disabled={saving}>Cancel</Button>
    <Button variant="primary" onclick={savePlayer} disabled={saving || !botName.trim() || !botLevelValid || !botWeightsValid}
      >{saving ? 'Saving…' : formTarget ? 'Save changes' : 'Add player'}</Button
    >
  </div>
{/snippet}

{#snippet grantForm()}
  <div class="flex items-center gap-2">
    <Plus class="h-4 w-4 shrink-0 text-zinc-400" />
    <h3 class="font-display text-sm font-bold text-zinc-100">Add item</h3>
  </div>
  <p class="mt-1.5 text-xs leading-relaxed text-zinc-500">
    Hands copies of one of this server's items to {inventoryTarget?.name ?? 'the player'}. Each copy starts with one use.
  </p>

  <div class="mt-4 grid gap-4 sm:grid-cols-[1fr_10rem]">
    <div>
      <span class={label}>Item</span>
      {#if catalogLoading}
        <p class="py-2 text-xs text-zinc-500">Loading the catalog…</p>
      {:else}
        <Combobox
          bind:value={grantItemId}
          options={grantable.map(item => ({ value: item.id, label: item.name }))}
          placeholder="Search items"
          label="Item"
          class="w-full"
          disabled={granting}
        />
      {/if}
      {#if catalog && !catalog.length}
        <p class="mt-1.5 text-[11px] text-zinc-500">This server has no items yet. Add them in the Items tab.</p>
      {:else if catalog && !grantable.length}
        <p class="mt-1.5 text-[11px] text-zinc-500">This player already holds every item in the catalog.</p>
      {/if}
    </div>
    <div>
      <span class={label}>Quantity</span>
      <Input
        bind:value={grantQuantity}
        inputmode="numeric"
        maxlength={2}
        placeholder="1"
        oninput={restrictTo(onlyDigits, value => (grantQuantity = value))}
        aria-label="Item quantity"
        disabled={granting}
      />
      {#if !grantValid && grantQuantity !== ''}
        <p class="mt-1.5 text-[11px] text-red-400">1 to {MAX_GRANT} copies.</p>
      {/if}
    </div>
  </div>

  <div class="mt-5 flex justify-end gap-2">
    <Button variant="ghost" onclick={() => (showGrant = false)} disabled={granting}>Cancel</Button>
    <Button variant="primary" onclick={saveGrant} disabled={granting || !grantValid}>{granting ? 'Adding…' : 'Add item'}</Button>
  </div>
{/snippet}

<div class="space-y-5">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <p class="text-xs text-zinc-500">
      {#if loaded}{total} {total === 1 ? 'player' : 'players'}{:else}&nbsp;{/if}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      {#if isAdmin}
        <Button variant="primary" onclick={() => (adding ? closeForm() : openAdd())}>
          <Plus class="h-3.5 w-3.5" />Add player
        </Button>
      {/if}
    </div>
  </div>

  <div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]">
    <div class="min-w-0 lg:col-start-2 lg:row-start-1">
      <div class="space-y-5">
        {#if adding}
          <div transition:slide={{ duration: 220, easing: cubicOut }}>
            <Card>
              {@render playerForm()}
            </Card>
          </div>
        {/if}

        {#if !loaded}
          <PlayersTableSkeleton />
        {:else}
          <Card flush>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead>
                  <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                    <th class={th}>Player</th>
                    <th class="{th} w-24">Type</th>
                    <th class="{th} w-20">Level</th>
                    <th class="{th} w-24 text-right">Coins</th>
                    <th class="{th} w-36">Joined</th>
                    <th class="{th} w-24"><span class="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-zinc-800/30">
                  {#each players as player (player.id)}
                    {@const playerCompareTone = compareTone(player.id)}
                    {@const full = comparedIds.length >= MAX_COMPARE}
                    <tr
                      class="transition-colors {selectedId === player.id || inventoryTarget?.id === player.id
                        ? 'bg-zinc-800/40'
                        : 'hover:bg-zinc-800/30'}"
                    >
                      <td class={td}>
                        <button
                          type="button"
                          class="flex w-full items-center gap-2.5 text-left"
                          onclick={() => (selectedId = player.id)}
                          aria-label="Show the stats of {player.name}"
                          title="Show the stats"
                        >
                          <Avatar src={player.avatar_url} name={player.name} id={player.user_id} size="sm" />
                          <span class="min-w-0 leading-4">
                            <span class="block truncate text-xs font-semibold text-zinc-100">{player.name}</span>
                            <span class="block truncate font-mono text-[11px] text-zinc-500">{player.user_id}</span>
                          </span>
                        </button>
                      </td>
                      <td class={td}>
                        {#if player.type === 'user'}
                          <Badge tone="success">User</Badge>
                        {:else}
                          <Badge tone={kindOf(player).tone}>{kindOf(player).label}</Badge>
                        {/if}
                      </td>
                      <td class="{td} text-zinc-300">{levelOf(player)}</td>
                      <td class="{td} text-right tabular-nums text-zinc-300">{player.coins.toLocaleString('en-US')}</td>
                      <td class="{td} text-zinc-400">{when(player.created_at)}</td>
                      <td class="{td} text-right">
                        <div class="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!playerCompareTone && full}
                            onclick={() => toggleCompare(player)}
                            aria-label="Compare {player.name}"
                            title={playerCompareTone
                              ? 'Remove from comparison'
                              : full
                                ? `Compare up to ${MAX_COMPARE} players`
                                : 'Compare with this player'}
                          >
                            <GitCompareArrows class="h-3.5 w-3.5 {playerCompareTone ? toneText[playerCompareTone] : ''}" />
                          </Button>
                          <RowMenu label="Actions for {player.name}" items={rowActions(player)} />
                        </div>
                      </td>
                    </tr>
                    {#if isAdmin && player.type === 'system' && formTarget?.id === player.id}
                      <tr>
                        <td colspan="6" class="p-0">
                          <div
                            class="border-t border-zinc-800/40 bg-zinc-800/10 p-5"
                            transition:slide={{ duration: 220, easing: cubicOut }}
                          >
                            {@render playerForm()}
                          </div>
                        </td>
                      </tr>
                    {/if}
                    {#if inventoryTarget?.id === player.id}
                      <tr>
                        <td colspan="6" class="p-0">
                          <div
                            class="border-t border-zinc-800/40 bg-zinc-800/10 p-5"
                            transition:slide={{ duration: 220, easing: cubicOut }}
                          >
                            <div class="flex flex-wrap items-center justify-between gap-3">
                              <div class="min-w-0">
                                <p class="text-sm font-semibold text-zinc-100">Inventory</p>
                                <p class="text-[11px] text-zinc-500">
                                  {inventory?.length ?? 0}
                                  {inventory?.length === 1 ? 'item' : 'items'}
                                </p>
                              </div>
                              <div class="flex items-center gap-2">
                                {#if isAdmin}
                                  <Button variant="secondary" size="sm" onclick={() => (showGrant ? (showGrant = false) : openGrant())}>
                                    <Plus class="h-3.5 w-3.5" />Add item
                                  </Button>
                                {/if}
                                <Button variant="ghost" size="icon" onclick={closeInventory} aria-label="Close inventory" title="Close">
                                  <X class="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>

                            {#if showGrant}
                              <div
                                class="mt-4 rounded-xl bg-zinc-800/20 p-4 ring-1 ring-zinc-800/60"
                                transition:slide={{ duration: 220, easing: cubicOut }}
                              >
                                {@render grantForm()}
                              </div>
                            {/if}

                            <div class="mt-4">
                              {#if inventoryLoading}
                                <div class="overflow-x-auto rounded-xl ring-1 ring-zinc-800/60">
                                  <table class="w-full text-sm">
                                    <thead>
                                      <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                                        <th class={th}>Item</th>
                                        <th class="{th} w-28">Type</th>
                                        <th class="{th} w-16">Level</th>
                                        <th class="{th} w-36 text-right">Count</th>
                                        <th class="{th} w-36 text-right">Uses left</th>
                                      </tr>
                                    </thead>
                                    <tbody class="divide-y divide-zinc-800/30" aria-hidden="true">
                                      {#each Array(3) as _, row (row)}
                                        <tr>
                                          <td class={td}><div class="h-3 w-2/3 rounded bg-zinc-800/40 animate-pulse"></div></td>
                                          <td class={td}><div class="h-5 w-16 rounded-md bg-zinc-800/40 animate-pulse"></div></td>
                                          <td class={td}><div class="h-3 w-6 rounded bg-zinc-800/40 animate-pulse"></div></td>
                                          <td class={td}>
                                            <div class="ml-auto h-3 w-8 rounded bg-zinc-800/40 animate-pulse"></div>
                                          </td>
                                          <td class={td}>
                                            <div class="ml-auto h-3 w-8 rounded bg-zinc-800/40 animate-pulse"></div>
                                          </td>
                                        </tr>
                                      {/each}
                                    </tbody>
                                  </table>
                                </div>
                              {:else}
                                <div class="overflow-x-auto rounded-xl ring-1 ring-zinc-800/60">
                                  <table class="w-full text-sm">
                                    <thead>
                                      <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                                        <th class={th}>Item</th>
                                        <th class="{th} w-28">Type</th>
                                        <th class="{th} w-16">Level</th>
                                        <th class="{th} w-36 text-right">Count</th>
                                        <th class="{th} w-36 text-right">Uses left</th>
                                      </tr>
                                    </thead>
                                    <tbody class="divide-y divide-zinc-800/30">
                                      {#each inventory ?? [] as item (item.id)}
                                        <tr class="transition-colors hover:bg-zinc-800/30">
                                          <td class={td}>
                                            <span class="block truncate text-xs font-semibold text-zinc-100">{item.name}</span>
                                          </td>
                                          <td class={td}><Badge tone="neutral">{titleCase(item.type)}</Badge></td>
                                          <td class="{td} text-zinc-300">{item.level}</td>
                                          <td class="{td} text-right tabular-nums text-zinc-300">{item.counted ? `×${item.count}` : '—'}</td
                                          >
                                          <td class="{td} text-right tabular-nums text-zinc-400"
                                            >{item.depreciating ? item.remaining_uses : '—'}</td
                                          >
                                        </tr>
                                      {:else}
                                        <tr>
                                          <td colspan="5" class="px-5 py-8 text-center text-xs text-zinc-500">
                                            {player.name} holds nothing right now. Items are won in a round.
                                          </td>
                                        </tr>
                                      {/each}
                                    </tbody>
                                  </table>
                                </div>
                              {/if}
                            </div>
                          </div>
                        </td>
                      </tr>
                    {/if}
                  {:else}
                    <tr>
                      <td colspan="6" class="px-5 py-12 text-center">
                        <p class="text-sm font-semibold text-zinc-300">{filtering ? 'No players match' : 'No players yet'}</p>
                        <p class="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
                          {filtering
                            ? 'Try another name, id or type.'
                            : 'Users join themselves with /invasion register in Discord. The dashboard can only add a system player.'}
                        </p>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            <div class="border-t border-zinc-800/40">
              <Pagination {page} {limit} {total} onPage={goTo} onLimit={setLimit} disabled={loading} />
            </div>
          </Card>
        {/if}
      </div>
    </div>

    <Card class="lg:col-start-1 lg:row-start-1">
      {#if subject}
        <div class="flex items-start justify-between gap-2">
          <SectionTitle icon={Swords} title="Player stats" />
          {#if !inventoryTarget}
            <Button
              variant="ghost"
              size="icon"
              onclick={() => {
                selectedId = null;
                compareParam.value = '';
              }}
              aria-label="Close player stats"
              title="Close"
            >
              <X class="h-3.5 w-3.5" />
            </Button>
          {/if}
        </div>

        <div class="mt-3 flex items-center gap-2.5">
          <Avatar src={subject.avatar_url} name={subject.name} id={subject.user_id} size="sm" />
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold text-zinc-100">{subject.name}</p>
            <p class="truncate font-mono text-[11px] text-zinc-500">{subject.user_id}</p>
          </div>
        </div>

        <div class="mt-2 flex flex-wrap gap-1.5">
          <Badge tone={subject.type === 'user' ? 'success' : 'neutral'}>{subject.type === 'user' ? 'User' : 'System'}</Badge>
          {#if subject.type === 'system'}
            <Badge tone={kindOf(subject).tone}>{kindOf(subject).label} boss</Badge>
          {/if}
          <Badge tone="neutral">Level {effectiveLevel}</Badge>
          {#if config}
            <Badge tone="info">{config.player_levelling_mode === 'schema' ? 'Server schema' : 'Built in'}</Badge>
          {/if}
        </div>

        <div class="mt-4 border-t border-zinc-800/40 pt-1">
          {#if !config}
            <p class="py-3 text-xs leading-relaxed text-zinc-500">Loading this server's level stats…</p>
          {:else if !config.player_level_stats.length}
            <p class="py-3 text-xs leading-relaxed text-zinc-500">
              This server has no level stats yet. Add them under Settings, Players, Levelling.
            </p>
          {:else if !levelStat}
            <p class="py-3 text-xs leading-relaxed text-zinc-500">
              No level stats are defined at or below level {effectiveLevel}.
            </p>
          {:else}
            <div class="flex justify-center pt-2">
              <RadarChart labels={radarLabels} max={radarMax} series={radarSeries} format={value => shortNumber(value)} size={230} />
            </div>

            {#if radarEntries.length > 1}
              <div class="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
                {#each radarEntries as entry (entry.player.id)}
                  <span class="flex min-w-0 items-center gap-1.5 text-xs text-zinc-400" title={entry.player.name}>
                    <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current {toneText[entry.tone]}"></span>
                    <span class="truncate">{entry.player.name}</span>
                  </span>
                {/each}
              </div>
            {/if}

            <div class="mt-4 border-t border-zinc-800/40 pt-1">
              {#if radarEntries.length > 1}
                {#each comparisonRows as row (row.label)}
                  <div class="border-b border-zinc-800/30 py-2 last:border-0">
                    <p class="{label} whitespace-nowrap">{row.label}</p>
                    <div class="mt-1 grid gap-1" style="grid-template-columns: repeat({row.values.length}, minmax(0, 1fr))">
                      {#each row.values as value, i (i)}
                        <span
                          class="truncate rounded-md px-1.5 py-0.5 text-center text-[11px] tabular-nums {tile[value.tone]} {value.best
                            ? 'font-semibold brightness-125'
                            : 'brightness-50'}"
                          title={value.exact}>{value.text}</span
                        >
                      {/each}
                    </div>
                  </div>
                {/each}
              {:else}
                <div class="grid grid-cols-2 gap-x-4">
                  {#each shownStats as stat (stat.key)}
                    <div class="flex items-center justify-between gap-2 border-b border-zinc-800/30 py-2">
                      <span class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{stat.label}</span>
                      <span class="flex items-baseline gap-1.5">
                        <span
                          class="text-sm font-semibold tabular-nums text-zinc-100"
                          title="{exactNumber(stat.base)} base · weight {stat.weight}% = {exactNumber(stat.value)}"
                          >{shortNumber(stat.value)}</span
                        >
                        {#if stat.weight !== 100}
                          <span class="text-[10px] font-medium text-zinc-500" title="Stat weight">{weightLabel(stat.weight)}</span>
                        {/if}
                      </span>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
        </div>

        <p class="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-500">
          <Info class="mt-px h-3 w-3 shrink-0" />
          The result is cached.
        </p>
      {:else}
        <div class="flex items-start justify-between gap-2">
          <SectionTitle icon={SlidersHorizontal} title="Filter" />
          {#if filtering}
            <Button variant="ghost" size="icon" onclick={clearFilters} aria-label="Clear filters" title="Clear filters">
              <X class="h-3.5 w-3.5" />
            </Button>
          {/if}
        </div>

        <div class="mt-3 space-y-3">
          <Input bind:value={searchText} oninput={commitSearch} icon={Search} placeholder="Search players" aria-label="Search players" />
          <div>
            <span class={label}>Type</span>
            <Select
              bind:value={typeParam.value}
              options={PLAYER_TYPE_OPTIONS}
              placeholder="All players"
              label="Player type"
              class="w-full"
              onchange={() => (pageParam.value = 1)}
            />
          </div>
        </div>
      {/if}
    </Card>
  </div>
</div>

<ConfirmModal
  show={Boolean(removeTarget)}
  title="Remove player"
  confirmLabel="Remove player"
  busyLabel="Removing…"
  busy={removing}
  onConfirm={removePlayer}
  onClose={() => (removeTarget = null)}
>
  <p>
    <strong class="text-zinc-200">{removeTarget?.name}</strong> leaves this server's invasion with everything they own: coins, items and their
    coin history.
  </p>
  {#if removeTarget?.type === 'user'}
    <p class="mt-2">They can register again with /invasion register.</p>
  {/if}
</ConfirmModal>
