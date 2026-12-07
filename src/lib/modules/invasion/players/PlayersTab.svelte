<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Combobox from '$lib/components/Combobox.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import Emoji from '$lib/components/Emoji.svelte';
  import Input from '$lib/components/Input.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import RadarChart from '$lib/components/RadarChart.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import Select from '$lib/components/Select.svelte';
  import Textarea from '$lib/components/Textarea.svelte';
  import ColorField from '$lib/components/ColorField.svelte';
  import FinalizeRoundModal from '$lib/modules/invasion/rounds/FinalizeRoundModal.svelte';
  import PlayersTableSkeleton from '$lib/modules/invasion/players/PlayersTableSkeleton.svelte';
  import { itemLabel } from '$lib/modules/invasion/items/item-label';
  import { api } from '$lib/api/endpoints';
  import type {
    InvasionConfig,
    InvasionItem,
    InvasionPlayer,
    InvasionPlayerAffinity,
    InvasionPlayerItem,
    InvasionPlayerLevelStat,
    InvasionPlayerRound,
    InvasionPlayerStatData,
    InvasionPlayerType,
    InvasionRoundPlayerOutcome,
    InvasionRoundStatus,
    InvasionRoundType,
    InvasionStatType,
    InvasionSystemKind,
    InvasionSystemRank,
    InvasionSystemMetaInput,
  } from '$lib/api/endpoints';
  import { pageTone } from '$lib/nav';
  import { label, td, th, toneText, type Tone } from '$lib/ui';
  import { onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { toast } from '$lib/stores/toast.svelte';
  import { router } from '$lib/stores/router.svelte';
  import {
    Backpack,
    Bot,
    ChevronDown,
    Coins,
    Flag,
    GitCompareArrows,
    Info,
    Package,
    PackageMinus,
    PackagePlus,
    Pencil,
    Plus,
    ScrollText,
    Search,
    SlidersHorizontal,
    Sparkles,
    Swords,
    Trash2,
    X,
  } from '@lucide/svelte';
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
  const MAX_STAT = 1_000_000_000;
  const MAX_COMPARE = 5;
  const MAX_GRANT = 99;
  const MAX_COIN_ADJUST = 2_147_483_647;
  const MAX_REASON = 300;
  const MAX_QUOTES = 10;
  const MAX_QUOTE_LENGTH = 200;
  const MAX_PERSONALITY = 60;
  // The threshold the Affinity tab draws each element's progress against; the bot owns the rule itself.
  const AFFINITY_UNLOCK_USES = 100;

  const COIN_DIRECTIONS = [
    { id: 'give', label: 'Give' },
    { id: 'take', label: 'Take' },
  ];

  const PANEL_TABS = [
    { id: 'inventory', label: 'Inventory', icon: Backpack },
    { id: 'affinity', label: 'Affinity', icon: Sparkles },
    { id: 'rounds', label: 'Rounds', icon: ScrollText },
    { id: 'editor', label: 'Editor', icon: Pencil },
  ] as const;

  const ROUND_TYPE_LABELS: Record<InvasionRoundType, string> = {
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
  const ROUND_STATUS_LABELS: Record<InvasionRoundStatus, string> = { started: 'Started', finished: 'Finished' };
  const ROUND_STATUS_TONES: Record<InvasionRoundStatus, 'info' | 'success'> = { started: 'info', finished: 'success' };
  const ROUND_OUTCOME_LABELS: Record<InvasionRoundPlayerOutcome, string> = { win: 'Won', draw: 'Draw', lose: 'Lost' };
  const ROUND_OUTCOME_TONES: Record<InvasionRoundPlayerOutcome, 'success' | 'neutral' | 'danger'> = {
    win: 'success',
    draw: 'neutral',
    lose: 'danger',
  };

  // The player filter, two single choices kept in the address: which rows (a member or an opponent) and, for an
  // opponent, the fight it stands in for. The dot carries the color its badge uses in the table.
  const TYPE_FILTERS = [
    { value: '', label: 'All' },
    { value: 'user', label: 'Users', dot: 'bg-emerald-400' },
    { value: 'system', label: 'System', dot: 'bg-orange-400' },
  ];

  // A system player stands in for one of four fights. The tone and the badge are what the table shows,
  // so a boss's kind reads at a glance.
  const KIND_OPTIONS: {
    value: InvasionSystemKind;
    label: string;
    hint: string;
    tone: 'brand' | 'warning' | 'info' | 'danger';
    dot: string;
  }[] = [
    { value: 'mission', label: 'Mission', hint: 'A story opponent', tone: 'brand', dot: 'bg-orange-400' },
    { value: 'challenge', label: 'Challenge', hint: 'A harder duel', tone: 'warning', dot: 'bg-amber-400' },
    { value: 'training', label: 'Training', hint: 'A practice fight', tone: 'info', dot: 'bg-sky-400' },
    { value: 'raid', label: 'Raid', hint: 'A guild-wide boss', tone: 'danger', dot: 'bg-red-400' },
  ];

  const KIND_FILTERS = KIND_OPTIONS.map(option => ({ value: option.value as string, label: option.label, dot: option.dot }));

  const STAT_TYPE_OPTIONS = [
    { id: 'weight', label: 'Weight' },
    { id: 'amount', label: 'Amount' },
  ];

  const kindOf = (player: InvasionPlayer) =>
    KIND_OPTIONS.find(option => option.value === (player.system_meta?.kind ?? 'raid')) ?? KIND_OPTIONS[3];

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

  const defaultStats = (value: string): Record<StatKey, string> => ({
    hp: value,
    mana: value,
    agility: value,
    attack: value,
    defense: value,
    stamina: value,
    accuracy: value,
  });

  const tone = pageTone();
  const compareParam = urlParam('compare');
  const inventoryParam = urlParam('inventory');
  // Which tab of an open player shows: the inventory or the editor of a system player.
  const panelParam = urlParam('ppanel', 'inventory');

  let players = $state<InvasionPlayer[]>([]);
  // Kept when the page changes, so the selected and compared players survive pagination.
  let cache = $state<Record<string, InvasionPlayer>>({});
  // The page, its size and the search live in the address, so a reload or a link keeps the same view.
  const pageParam = urlNumber('page', 1);
  const limitParam = urlNumber('limit', 10);
  const qParam = urlParam('q');
  // Scoped to this tab: the rounds, items and transactions tabs keep their own `?type`, so a value left in the
  // address by one is never read as a player type (and the API never sees a type it does not know).
  const typeParam = urlParam('ptype');
  const kindParam = urlParam('kind');
  const page = $derived(pageParam.value);
  const limit = $derived(limitParam.value);
  const search = $derived(qParam.value.trim());
  const filtering = $derived(Boolean(qParam.value || typeParam.value || kindParam.value));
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
    router.setQuery({ q: null, ptype: null, kind: null, page: null });
  }

  // A member carries no kind, so narrowing the type to users drops it; switching back to everything starts from
  // no kind rather than from one the user cannot see.
  function setType(value: string) {
    const patch: Record<string, string | null> = { ptype: value, page: null };
    if (value === 'user') patch.kind = null;
    router.setQuery(patch);
  }

  function setKind(value: string) {
    router.setQuery({ kind: kindParam.value === value ? null : value, page: null });
  }

  // What the address is narrowing, shown beside the count so an applied filter remains visible once the sidebar
  // gives way to the stats of an open player. Each chip removes its own filter.
  const activeFilters = $derived.by(() => {
    const chips: { key: string; label: string; dot?: string; clear: () => void }[] = [];
    if (search)
      chips.push({
        key: 'q',
        label: `"${search}"`,
        clear: () => {
          searchText = '';
          router.setQuery({ q: null, page: null });
        },
      });
    const type = TYPE_FILTERS.find(entry => entry.value === typeParam.value);
    if (type) chips.push({ key: 'ptype', label: type.label, dot: type.dot, clear: () => setType('') });
    const kind = KIND_OPTIONS.find(entry => entry.value === kindParam.value);
    if (kind) chips.push({ key: 'kind', label: `Kind: ${kind.label}`, dot: kind.dot, clear: () => setKind(kind.value) });
    return chips;
  });

  let selectedId = $state<string | null>(null);

  let adding = $state(false);
  let formTarget = $state<InvasionPlayer | null>(null);
  let botName = $state('');
  let botLevel = $state('1');
  let botKind = $state<InvasionSystemKind>('raid');
  let botRankId = $state('');
  let botQuotes = $state('');
  let botPersonality = $state('');
  let botColor = $state('');
  let systemRanks = $state<InvasionSystemRank[]>([]);
  let ranksLoaded = false;
  let botStatType = $state<InvasionStatType>('weight');
  let botStats = $state<Record<StatKey, string>>(defaultStats('100'));
  let saving = $state(false);

  const RANK_OPTIONS = $derived(
    systemRanks.map(rank => ({ value: rank.id, label: `${rank.name} · up to ${rank.max_coin_rewards.toLocaleString('en-US')} coins` })),
  );

  async function ensureRanks() {
    if (ranksLoaded) return;
    try {
      systemRanks = (await api.invasion.systemRanks(guildId)).ranks;
      ranksLoaded = true;
    } catch (e: any) {
      toast('error', e.message);
    }
  }

  let inventory = $state<InvasionPlayerItem[] | null>(null);
  let inventoryTotal = $state(0);
  let inventoryPage = $state(1);
  let inventoryLimit = $state(10);
  let inventoryLoading = $state(false);
  // The inventory search is typed freely and sent after a pause; it narrows whose bag is shown, not the
  // player table.
  let inventorySearch = $state('');
  let inventorySearchText = $state('');
  let committingInventory: ReturnType<typeof setTimeout>;
  // Whose inventory the state above belongs to, so a page change does not close an open grant form.
  let inventoryOwner: string | null = null;
  // The counter drops any answer for an inventory the address has already left.
  let inventoryRequest = 0;

  function commitInventorySearch() {
    clearTimeout(committingInventory);
    committingInventory = setTimeout(() => {
      const next = inventorySearchText.trim();
      if (next === inventorySearch) return;
      inventorySearch = next;
      inventoryPage = 1;
    }, 300);
  }

  // The Rounds tab of an open player, one page at a time.
  let playerRounds = $state<InvasionPlayerRound[]>([]);
  let playerRoundsTotal = $state(0);
  let playerRoundsPage = $state(1);
  let playerRoundsLimit = $state(10);
  let playerRoundsLoading = $state(false);
  // Whose rounds the state above belongs to, so a page change or a tab switch keeps the list.
  let playerRoundsOwner: string | null = null;
  let playerRoundsRequest = 0;
  let finalizeTarget = $state<InvasionPlayerRound | null>(null);

  // The Affinity tab of an open player: every element with that player's progress on it. Read-only, so it
  // is fetched afresh each time the tab or the player changes.
  let affinities = $state<InvasionPlayerAffinity[] | null>(null);
  let affinitiesLoading = $state(false);
  let affinitiesOwner: string | null = null;
  let affinitiesRequest = 0;

  let catalog = $state<InvasionItem[] | null>(null);
  let catalogLoading = $state(false);
  let showGrant = $state(false);
  let grantItemId = $state('');
  let grantQuantity = $state('1');
  let grantReason = $state('');
  let granting = $state(false);

  const grantValid = $derived(Boolean(grantItemId) && Number(grantQuantity) >= 1 && Number(grantQuantity) <= MAX_GRANT);

  // An inventory holds each item once, so the picker only offers what the player does not already own.
  const grantable = $derived((catalog ?? []).filter(item => !inventory?.some(owned => owned.item_id === item.id)));

  let removeTarget = $state<InvasionPlayer | null>(null);
  let removing = $state(false);

  // Coins and items are moved by hand with a reason, the same two rules the bot enforces: the amount must
  // be a whole number above zero, and the reason is required and kept in the audit log.
  let coinTarget = $state<InvasionPlayer | null>(null);
  let coinDirection = $state<'give' | 'take'>('give');
  let coinAmount = $state('');
  let coinReason = $state('');
  let adjusting = $state(false);
  const coinValid = $derived(
    Number(coinAmount) >= 1 && Number(coinAmount) <= MAX_COIN_ADJUST && coinReason.trim().length > 0 && Boolean(coinTarget),
  );

  let revokeTarget = $state<{ player: InvasionPlayer; item: InvasionPlayerItem } | null>(null);
  let revokeQuantity = $state('1');
  let revokeReason = $state('');
  let revoking = $state(false);
  const revokeValid = $derived(
    Boolean(revokeTarget) &&
      Number(revokeQuantity) >= 1 &&
      Number(revokeQuantity) <= (revokeTarget?.item.count ?? 0) &&
      revokeReason.trim().length > 0,
  );

  const botLevelValid = $derived(Number(botLevel) >= 1 && Number(botLevel) <= MAX_LEVEL);
  // One quote per line. Blank lines are dropped, so a trailing newline never fails the form.
  const botQuoteLines = $derived(
    botQuotes
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean),
  );
  const botQuotesValid = $derived(botQuoteLines.length <= MAX_QUOTES && botQuoteLines.every(line => line.length <= MAX_QUOTE_LENGTH));
  const botPersonalityValid = $derived(botPersonality.length <= MAX_PERSONALITY);
  const botStatsValid = $derived(
    STAT_FIELDS.every(field => {
      const text = botStats[field.key];
      if (text === '') return true;
      const max = botStatType === 'weight' ? MAX_WEIGHT : MAX_STAT;
      return Number(text) >= 0 && Number(text) <= max;
    }),
  );

  // Switching how the numbers are read resets them: a percentage means nothing as an amount. An empty amount
  // keeps the level's own value, so the field starts blank instead of at a tiny 100.
  function setStatType(value: string) {
    const next: InvasionStatType = value === 'amount' ? 'amount' : 'weight';
    botStatType = next;
    botStats = defaultStats(next === 'weight' ? '100' : '');
  }

  async function load() {
    const request = ++playersRequest;
    loading = true;
    try {
      const result = await api.invasion.players(guildId, {
        page,
        limit,
        search: search || undefined,
        type: (typeParam.value || undefined) as InvasionPlayerType | undefined,
        kind: (kindParam.value || undefined) as InvasionSystemKind | undefined,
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
    void [guildId, page, limit, search, typeParam.value, kindParam.value];
    untrack(() => void load());
  });

  async function loadInventory() {
    const id = inventoryParam.value;
    const request = ++inventoryRequest;
    if (inventoryOwner !== id) {
      inventoryOwner = id;
      showGrant = false;
    }
    inventory = null;
    if (!id) {
      inventoryLoading = false;
      return;
    }
    inventoryLoading = true;
    try {
      const result = await api.invasion.playerItems(guildId, id, {
        page: inventoryPage,
        limit: inventoryLimit,
        search: inventorySearch || undefined,
      });
      if (request !== inventoryRequest) return;
      const pages = Math.max(Math.ceil(result.total / inventoryLimit), 1);
      if (inventoryPage > pages) {
        inventoryPage = pages;
        return;
      }
      inventory = result.items;
      inventoryTotal = result.total;
    } catch (e: any) {
      if (request !== inventoryRequest) return;
      toast('error', e.message);
      inventoryParam.value = '';
    } finally {
      if (request === inventoryRequest) inventoryLoading = false;
    }
  }

  $effect(() => {
    void [guildId, inventoryParam.value, inventoryPage, inventoryLimit, inventorySearch];
    untrack(() => void loadInventory());
  });

  async function loadPlayerRounds() {
    const id = inventoryParam.value;
    if (!id) {
      playerRoundsRequest++;
      playerRoundsLoading = false;
      return;
    }
    const request = ++playerRoundsRequest;
    const fresh = playerRoundsOwner !== id;
    const pageNo = fresh ? 1 : playerRoundsPage;
    playerRoundsOwner = id;
    if (fresh) {
      playerRounds = [];
      playerRoundsTotal = 0;
      if (playerRoundsPage !== 1) playerRoundsPage = 1;
    }
    playerRoundsLoading = true;
    try {
      const result = await api.invasion.playerRounds(guildId, id, { page: pageNo, limit: playerRoundsLimit });
      if (request !== playerRoundsRequest) return;
      const pages = Math.max(Math.ceil(result.pagination.total / playerRoundsLimit), 1);
      if (pageNo > pages) {
        playerRoundsPage = pages;
        return;
      }
      playerRounds = result.rounds;
      playerRoundsTotal = result.pagination.total;
    } catch (e: any) {
      if (request !== playerRoundsRequest) return;
      toast('error', e.message);
    } finally {
      if (request === playerRoundsRequest) playerRoundsLoading = false;
    }
  }

  $effect(() => {
    const id = inventoryParam.value;
    const view = panelParam.value;
    void playerRoundsPage;
    void playerRoundsLimit;
    untrack(() => {
      if (!id || view !== 'rounds') return;
      void loadPlayerRounds();
    });
  });

  async function loadAffinities() {
    const id = inventoryParam.value;
    if (!id) {
      affinitiesRequest++;
      affinitiesLoading = false;
      return;
    }
    const request = ++affinitiesRequest;
    if (affinitiesOwner !== id) {
      affinitiesOwner = id;
      affinities = null;
    }
    affinitiesLoading = true;
    try {
      const result = await api.invasion.playerAffinities(guildId, id);
      if (request !== affinitiesRequest) return;
      affinities = result.affinities;
    } catch (e: any) {
      if (request !== affinitiesRequest) return;
      toast('error', e.message);
    } finally {
      if (request === affinitiesRequest) affinitiesLoading = false;
    }
  }

  $effect(() => {
    const id = inventoryParam.value;
    const view = panelParam.value;
    untrack(() => {
      if (!id || view !== 'affinity') return;
      void loadAffinities();
    });
  });

  async function refreshAfterFinalize() {
    await loadPlayerRounds();
    await load();
    if (inventoryParam.value) await loadInventory();
  }

  const selected = $derived(selectedId ? (cache[selectedId] ?? null) : null);

  const inventoryTarget = $derived(
    inventoryParam.value ? (cache[inventoryParam.value] ?? players.find(player => player.id === inventoryParam.value) ?? null) : null,
  );

  // A system player has no levelling of its own: the level an admin typed is what it uses. A member
  // follows the guild's levelling mode.
  const levelOf = (player: InvasionPlayer) =>
    player.type === 'system' || config?.player_levelling_mode !== 'schema' ? player.level : (player.guild_level ?? 1);

  // Only a system player that is not a training opponent carries a stat tuning; everyone else reads the
  // level's own values.
  const statMetaOf = (player: InvasionPlayer) =>
    player.type === 'system' && (player.system_meta?.kind ?? 'raid') !== 'training' ? player.system_meta : null;

  const levelStatOf = (player: InvasionPlayer): InvasionPlayerLevelStat | null => {
    if (!config?.player_level_stats.length) return null;
    const level = levelOf(player);
    const sorted = [...config.player_level_stats].sort((a, b) => a.level - b.level);
    return sorted.reduce<InvasionPlayerLevelStat | null>((found, entry) => (entry.level <= level ? entry : found), null);
  };

  const statValuesOf = (player: InvasionPlayer) => {
    const stat = levelStatOf(player);
    if (!stat) return STAT_FIELDS.map(() => 0);
    const meta = statMetaOf(player);
    const direct = meta?.stat_type === 'amount';
    const tuned = meta?.stat_data ?? {};
    return STAT_FIELDS.map(field => {
      const raw = stat[field.key];
      const value = tuned[field.key];
      return direct ? (value ?? raw) : Math.round((raw * (value ?? 100)) / 100);
    });
  };

  // The comparison holds up to `MAX_COMPARE` players picked with the compare icon, kept in the address
  // as a comma-separated list. The selected row, when it is not among them, is the panel's own line.
  const comparedIds = $derived(compareParam.value ? compareParam.value.split(',').filter(Boolean) : []);
  const comparedPlayers = $derived(
    comparedIds
      .map(id => cache[id] ?? players.find(player => player.id === id))
      .filter((player): player is InvasionPlayer => Boolean(player)),
  );

  // What the panel describes: the selected player, else the first compared one. Opening a row's accordion
  // does not hijack the panel; inspection stays tied to Compare.
  const subject = $derived(selected ?? comparedPlayers[0] ?? null);

  const effectiveLevel = $derived(subject ? levelOf(subject) : 0);
  const levelStat = $derived(subject ? levelStatOf(subject) : null);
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
    return STAT_FIELDS.map(field => {
      const raws = entries.map(entry => statValuesOf(entry.player)[STAT_FIELDS.indexOf(field)]);
      const top = Math.max(...raws);
      const leaders = raws.filter(value => value === top).length;
      const hasLeader = entries.length > 1 && top > 0 && leaders === 1;
      return {
        label: field.label,
        values: entries.map((entry, i) => {
          const meta = statMetaOf(entry.player);
          const tuned = meta?.stat_data?.[field.key];
          const note = tuned === undefined ? '' : meta?.stat_type === 'amount' ? ` · amount ${exactNumber(tuned)}` : ` · weight ${tuned}%`;
          return {
            text: shortNumber(raws[i]),
            hint: `${exactNumber(raws[i])}${note}`,
            tone: entry.tone,
            best: hasLeader && raws[i] === top,
            dim: hasLeader && raws[i] !== top,
          };
        }),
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
    botRankId = '';
    botQuotes = '';
    botPersonality = '';
    botColor = '';
    botStatType = 'weight';
    botStats = defaultStats('100');
    adding = true;
    void ensureRanks();
  }

  function openEdit(player: InvasionPlayer) {
    if (formTarget?.id === player.id) {
      inventoryParam.value = player.id;
      panelParam.value = 'editor';
      return;
    }
    cache[player.id] = player;
    formTarget = player;
    inventoryPage = 1;
    inventoryParam.value = player.id;
    panelParam.value = 'editor';
    botName = player.name;
    botLevel = String(player.level);
    botKind = player.system_meta?.kind ?? 'raid';
    botRankId = player.system_meta?.rank_id ?? '';
    botQuotes = (player.system_meta?.quotes ?? []).join('\n');
    botPersonality = player.system_meta?.personality ?? '';
    botColor = player.system_meta?.color ?? '';
    botStatType = player.system_meta?.stat_type ?? 'weight';
    botStats = defaultStats(botStatType === 'weight' ? '100' : '');
    for (const field of STAT_FIELDS) {
      const value = player.system_meta?.stat_data?.[field.key];
      if (value !== undefined) botStats[field.key] = String(value);
    }
    adding = false;
    void ensureRanks();
  }

  function closeForm() {
    adding = false;
    formTarget = null;
    panelParam.value = 'inventory';
  }

  async function savePlayer() {
    saving = true;
    const editing = formTarget;
    try {
      const stat_data: InvasionPlayerStatData = {};
      for (const field of STAT_FIELDS) {
        const text = botStats[field.key];
        if (text !== '') stat_data[field.key] = Number(text);
      }
      const system_meta: InvasionSystemMetaInput = {
        kind: botKind,
        rank_id: botRankId || null,
        quotes: botQuoteLines,
        personality: botPersonality.trim() || null,
        color: botColor || null,
        stat_type: botStatType,
        stat_data,
      };
      const input = {
        name: botName.trim(),
        level: Number(botLevel),
        system_meta,
      };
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
    inventoryPage = 1;
    if (inventoryParam.value !== player.id) {
      inventorySearch = '';
      inventorySearchText = '';
    }
    if (playerRoundsOwner !== player.id) playerRoundsPage = 1;
    inventoryParam.value = player.id;
    panelParam.value = 'inventory';
  }

  function closeInventory() {
    inventoryParam.value = '';
    formTarget = null;
    panelParam.value = 'inventory';
    showGrant = false;
    inventorySearch = '';
    inventorySearchText = '';
  }

  function togglePlayer(player: InvasionPlayer) {
    if (inventoryTarget?.id === player.id) closeInventory();
    else openInventory(player);
  }

  function toggleGrant() {
    if (panelParam.value !== 'inventory') panelParam.value = 'inventory';
    if (showGrant) showGrant = false;
    else void openGrant();
  }

  async function openGrant() {
    if (!inventoryTarget) return;
    grantItemId = '';
    grantQuantity = '1';
    grantReason = '';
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
      const result = await api.invasion.grantPlayerItem(
        guildId,
        inventoryTarget.id,
        {
          item_id: grantItemId,
          quantity: Number(grantQuantity),
          reason: grantReason.trim() || undefined,
        },
        { page: inventoryPage, limit: inventoryLimit, search: inventorySearch || undefined },
      );
      inventory = result.items;
      inventoryTotal = result.total;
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

  function openCoins(player: InvasionPlayer) {
    coinTarget = player;
    coinDirection = 'give';
    coinAmount = '';
    coinReason = '';
  }

  async function saveCoins() {
    if (!coinTarget || !coinValid) return;
    const player = coinTarget;
    const amount = coinDirection === 'give' ? Number(coinAmount) : -Number(coinAmount);
    adjusting = true;
    try {
      const updated = await api.invasion.adjustPlayerCoins(guildId, player.id, { amount, reason: coinReason.trim() });
      cache[updated.id] = updated;
      players = players.map(entry => (entry.id === updated.id ? updated : entry));
      coinTarget = null;
      toast(
        'success',
        `${coinDirection === 'give' ? 'Gave' : 'Took'} ${Math.abs(amount).toLocaleString('en-US')} coins ${coinDirection === 'give' ? 'to' : 'from'} ${player.name}`,
      );
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      adjusting = false;
    }
  }

  function openRevoke(player: InvasionPlayer, item: InvasionPlayerItem) {
    revokeTarget = { player, item };
    revokeQuantity = '1';
    revokeReason = '';
  }

  async function saveRevoke() {
    if (!revokeTarget || !revokeValid) return;
    const { player, item } = revokeTarget;
    const quantity = Number(revokeQuantity);
    revoking = true;
    try {
      const result = await api.invasion.revokePlayerItem(
        guildId,
        player.id,
        item.item_id,
        {
          quantity,
          reason: revokeReason.trim(),
        },
        { page: inventoryPage, limit: inventoryLimit, search: inventorySearch || undefined },
      );
      inventory = result.items;
      inventoryTotal = result.total;
      const pages = Math.max(Math.ceil(result.total / inventoryLimit), 1);
      if (inventoryPage > pages) inventoryPage = pages;
      revokeTarget = null;
      toast('success', `Took ${quantity} × ${titleCase(item.name)} from ${player.name}`);
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      revoking = false;
    }
  }
</script>

{#snippet filterRow(rows: { value: string; label: string; dot?: string }[], active: string, pick: (value: string) => void)}
  <div class="flex flex-wrap gap-1.5">
    {#each rows as row (row.value)}
      <button
        type="button"
        onclick={() => pick(row.value)}
        aria-pressed={active === row.value}
        class="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors {active ===
        row.value
          ? 'border-blue-500/50 bg-blue-500/10 text-zinc-100'
          : 'border-zinc-800/60 bg-zinc-800/20 text-zinc-400 hover:border-zinc-700 hover:bg-zinc-800/40 hover:text-zinc-200'}"
      >
        {#if row.dot}
          <span class="h-1.5 w-1.5 shrink-0 rounded-full {row.dot}"></span>
        {/if}
        {row.label}
      </button>
    {/each}
  </div>
{/snippet}

{#snippet playerForm()}
  {#if !formTarget}
    <div class="flex items-center gap-2">
      <Bot class="h-4 w-4 shrink-0 text-zinc-400" />
      <h3 class="font-display text-sm font-bold text-zinc-100">Add player</h3>
    </div>
    <p class="mt-1.5 text-xs leading-relaxed text-zinc-500">An opponent the module controls. Users join with /invasion register.</p>
  {/if}

  <div class="mt-4 space-y-4">
    <div class="grid gap-4 sm:grid-cols-[1fr_7rem_15rem]">
      <div>
        <span class={label}>Name</span>
        <Input bind:value={botName} maxlength={100} placeholder="Opponent name" aria-label="System player name" disabled={saving} />
      </div>
      <div>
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
      <div>
        <span class={label}>System rank</span>
        <Select bind:value={botRankId} options={RANK_OPTIONS} placeholder="No rank" label="System rank" class="w-full" disabled={saving} />
      </div>
    </div>
    <div>
      <span class={label}>Boss kind</span>
      <div class="mt-1.5 grid gap-2 sm:grid-cols-4">
        {#each KIND_OPTIONS as option (option.value)}
          <button
            type="button"
            onclick={() => (botKind = option.value)}
            disabled={saving}
            aria-pressed={botKind === option.value}
            class="rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 {botKind ===
            option.value
              ? 'border-blue-500/50 bg-blue-500/10'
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
    <div class="border-t border-zinc-800/40 pt-3">
      <div class="flex items-baseline justify-between gap-2">
        <span class="text-xs font-semibold text-zinc-200">Voice & card</span>
        <span class="text-[11px] text-zinc-500">What it says, how it acts and its colour</span>
      </div>
      <div class="mt-2 grid gap-4 sm:grid-cols-2">
        <div class="sm:col-span-2">
          <span class={label}
            >Quotes <span class="font-normal normal-case tracking-normal text-zinc-500">(one per line, max {MAX_QUOTES})</span></span
          >
          <Textarea
            bind:value={botQuotes}
            rows={3}
            placeholder="What it says when a round against it opens"
            aria-label="System player quotes"
            disabled={saving}
          />
          {#if !botQuotesValid}
            <p class="mt-1.5 text-[11px] text-red-400">Up to {MAX_QUOTES} quotes of {MAX_QUOTE_LENGTH} characters each.</p>
          {/if}
        </div>
        <div>
          <span class={label}>Personality</span>
          <Input
            bind:value={botPersonality}
            maxlength={MAX_PERSONALITY}
            placeholder="How it should behave"
            aria-label="System player personality"
            disabled={saving}
          />
          {#if !botPersonalityValid}
            <p class="mt-1.5 text-[11px] text-red-400">Up to {MAX_PERSONALITY} characters.</p>
          {/if}
        </div>
        <div>
          <ColorField bind:value={botColor} label="Card colour" optional disabled={saving} />
        </div>
      </div>
    </div>
    <div class="border-t border-zinc-800/40 pt-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-semibold text-zinc-200">Stat override</span>
        <SegmentedControl value={botStatType} options={STAT_TYPE_OPTIONS} label="Stat override type" onchange={setStatType} />
      </div>
      <p class="mt-1 text-[11px] text-zinc-500">
        {botStatType === 'weight'
          ? "% of the level's stats · 100 keeps the level's value"
          : "Direct stat values · blank keeps the level's value"}
      </p>
      <div class="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {#each STAT_FIELDS as field (field.key)}
          <label class="block">
            <span class="mb-1 block text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500" title={field.label}
              >{field.short}</span
            >
            <Input
              bind:value={botStats[field.key]}
              inputmode="numeric"
              maxlength={botStatType === 'weight' ? 4 : 10}
              placeholder={botStatType === 'weight' ? '100' : '—'}
              oninput={restrictTo(onlyDigits, value => (botStats[field.key] = value))}
              aria-label="{field.label} {botStatType === 'weight' ? 'weight' : 'amount'}"
              class="text-center"
              disabled={saving}
            />
          </label>
        {/each}
      </div>
      {#if !botStatsValid}
        <p class="mt-1.5 text-[11px] text-red-400">
          Each {botStatType === 'weight' ? `weight is 0 to ${MAX_WEIGHT}` : `amount is 0 to ${MAX_STAT.toLocaleString('en-US')}`}.
        </p>
      {/if}
    </div>
  </div>

  <div class="mt-5 flex justify-end gap-2">
    <Button variant="ghost" onclick={closeForm} disabled={saving}>Cancel</Button>
    <Button
      variant="primary"
      onclick={savePlayer}
      disabled={saving || !botName.trim() || !botLevelValid || !botStatsValid || !botQuotesValid || !botPersonalityValid}
      >{saving ? 'Saving…' : formTarget ? 'Save changes' : 'Add player'}</Button
    >
  </div>
{/snippet}

{#snippet grantForm()}
  <div class="flex items-center gap-2">
    <Plus class="h-4 w-4 shrink-0 text-zinc-400" />
    <h3 class="font-display text-sm font-bold text-zinc-100">Mod Grant</h3>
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

  <div class="mt-3">
    <span class={label}>Reason <span class="font-normal normal-case tracking-normal text-zinc-500">(optional)</span></span>
    <Input
      bind:value={grantReason}
      maxlength={MAX_REASON}
      placeholder="Why the item is handed over"
      aria-label="Reason"
      disabled={granting}
    />
  </div>

  <div class="mt-5 flex justify-end gap-2">
    <Button variant="ghost" onclick={() => (showGrant = false)} disabled={granting}>Cancel</Button>
    <Button variant="primary" onclick={saveGrant} disabled={granting || !grantValid}>{granting ? 'Adding…' : 'Mod Grant'}</Button>
  </div>
{/snippet}

{#snippet playerRoundsPanel(player: InvasionPlayer)}
  <p class="mt-4 text-[11px] text-zinc-500">
    {playerRoundsTotal}
    {playerRoundsTotal === 1 ? 'round' : 'rounds'}
  </p>

  <div class="mt-4">
    {#if playerRoundsLoading && !playerRounds.length}
      <div class="overflow-x-auto rounded-xl ring-1 ring-zinc-800/60">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
              <th class="{th} w-16">#</th>
              <th class={th}>Type</th>
              <th class="{th} w-24">Status</th>
              <th class="{th} w-24">Outcome</th>
              <th class="{th} w-28 text-right">Damage</th>
              <th class="{th} w-28">Started</th>
              <th class="{th} w-12"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-800/30" aria-hidden="true">
            {#each Array(3) as _, row (row)}
              <tr>
                <td class={td}><div class="h-3 w-6 rounded bg-zinc-800/40 animate-pulse"></div></td>
                <td class={td}><div class="h-3 w-2/3 rounded bg-zinc-800/40 animate-pulse"></div></td>
                <td class={td}><div class="h-5 w-16 rounded-md bg-zinc-800/40 animate-pulse"></div></td>
                <td class={td}><div class="h-5 w-16 rounded-md bg-zinc-800/40 animate-pulse"></div></td>
                <td class={td}><div class="ml-auto h-3 w-8 rounded bg-zinc-800/40 animate-pulse"></div></td>
                <td class={td}><div class="h-3 w-20 rounded bg-zinc-800/40 animate-pulse"></div></td>
                <td class={td}></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <div class="rounded-xl ring-1 ring-zinc-800/60">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                <th class="{th} w-16">#</th>
                <th class={th}>Type</th>
                <th class="{th} w-24">Status</th>
                <th class="{th} w-24">Outcome</th>
                <th class="{th} w-28 text-right">Damage</th>
                <th class="{th} w-28">Started</th>
                <th class="{th} w-12"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-800/30">
              {#each playerRounds as round (round.id)}
                <tr class="transition-colors hover:bg-zinc-800/30">
                  <td class="{td} tabular-nums text-zinc-500">#{round.number}</td>
                  <td class={td}>
                    <span class="flex items-center gap-2">
                      <span class="text-xs font-semibold text-zinc-100">{ROUND_TYPE_LABELS[round.type]}</span>
                      {#if round.mvp}
                        <Badge tone="warning">MVP</Badge>
                      {/if}
                    </span>
                  </td>
                  <td class={td}>
                    <Badge tone={ROUND_STATUS_TONES[round.status]}>{ROUND_STATUS_LABELS[round.status]}</Badge>
                  </td>
                  <td class={td}>
                    {#if round.outcome}
                      <Badge tone={ROUND_OUTCOME_TONES[round.outcome]}>{ROUND_OUTCOME_LABELS[round.outcome]}</Badge>
                    {:else}
                      <span class="text-xs text-zinc-500">None</span>
                    {/if}
                  </td>
                  <td class="{td} text-right tabular-nums text-zinc-300">{round.damage_dealt.toLocaleString('en-US')}</td>
                  <td class="{td} text-zinc-400">{when(round.created_at)}</td>
                  <td class="{td} text-right">
                    {#if isAdmin && round.status === 'started'}
                      <Button
                        variant="ghost"
                        size="icon"
                        onclick={() => (finalizeTarget = round)}
                        aria-label="Finalize round #{round.number}"
                        title="Finalize this round"
                      >
                        <Flag class="h-3.5 w-3.5 text-blue-400" />
                      </Button>
                    {/if}
                  </td>
                </tr>
              {:else}
                <tr>
                  <td colspan="7" class="px-5 py-8 text-center text-xs text-zinc-500">
                    {player.name} has not joined a round yet.
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if playerRoundsTotal > 0}
          <Pagination
            page={playerRoundsPage}
            limit={playerRoundsLimit}
            total={playerRoundsTotal}
            onPage={value => (playerRoundsPage = value)}
            onLimit={value => {
              playerRoundsLimit = value;
              playerRoundsPage = 1;
            }}
          />
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

{#snippet playerAffinityPanel(player: InvasionPlayer)}
  {@const listed = affinities ?? []}
  <p class="mt-4 text-[11px] text-zinc-500">
    {listed.filter(entry => entry.unlocked).length} of {listed.length} elements unlocked ・ progress from {player.name}'s successful
    technique uses
  </p>

  <div class="mt-3">
    {#if affinitiesLoading && !affinities}
      <div class="rounded-xl ring-1 ring-zinc-800/60" aria-hidden="true">
        <ul class="divide-y divide-zinc-800/30">
          {#each Array(3) as _, row (row)}
            <li class="flex items-center gap-3 px-3 py-2">
              <div class="h-8 w-8 shrink-0 rounded-lg bg-zinc-800/40 animate-pulse"></div>
              <div class="min-w-0 flex-1 space-y-1.5">
                <div class="h-3 w-1/3 rounded bg-zinc-800/40 animate-pulse"></div>
                <div class="h-1.5 w-full rounded-full bg-zinc-800/40 animate-pulse"></div>
              </div>
              <div class="h-3 w-12 rounded bg-zinc-800/40 animate-pulse"></div>
            </li>
          {/each}
        </ul>
      </div>
    {:else}
      <div class="rounded-xl ring-1 ring-zinc-800/60">
        <ul class="divide-y divide-zinc-800/30">
          {#each listed as entry (entry.id)}
            <li class="flex items-center gap-3 px-3 py-2">
              <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800/60 ring-1 ring-zinc-700/50">
                {#if entry.emoji}
                  <Emoji value={entry.emoji} size="h-4 w-4" />
                {:else}
                  <Sparkles class="h-3.5 w-3.5 text-zinc-500" />
                {/if}
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="truncate text-xs font-semibold text-zinc-100">{entry.name}</span>
                  {#if entry.unlocked}
                    <Badge tone="success">Unlocked</Badge>
                  {/if}
                </div>
                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    class="h-full rounded-full bg-blue-500"
                    style="width: {Math.min(100, (entry.uses / AFFINITY_UNLOCK_USES) * 100)}%"
                  ></div>
                </div>
              </div>
              <div class="shrink-0 text-right">
                <div class="text-xs tabular-nums text-zinc-300">{entry.uses}/{AFFINITY_UNLOCK_USES}</div>
                <div class="text-[11px] tabular-nums text-zinc-500">+{Math.round(entry.mastery)}% release</div>
              </div>
            </li>
          {:else}
            <li class="px-5 py-8 text-center text-xs text-zinc-500">This server has not set up any elements yet.</li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet playerPanel(player: InvasionPlayer)}
  {@const editorActive = panelParam.value === 'editor' && isAdmin && player.type === 'system'}
  {@const roundsActive = panelParam.value === 'rounds'}
  {@const affinityActive = panelParam.value === 'affinity'}
  {@const inventoryActive = !editorActive && !roundsActive && !affinityActive}
  <div class="flex items-center justify-between gap-3 border-zinc-800/60">
    <div class="flex items-center gap-1" role="tablist" aria-label="Player section">
      {#each PANEL_TABS as tab (tab.id)}
        {#if tab.id !== 'editor' || (isAdmin && player.type === 'system')}
          {@const active =
            tab.id === 'editor'
              ? editorActive
              : tab.id === 'rounds'
                ? roundsActive
                : tab.id === 'affinity'
                  ? affinityActive
                  : inventoryActive}
          {@const Icon = tab.icon}
          <button
            type="button"
            role="tab"
            aria-selected={active}
            onclick={() => {
              if (tab.id === 'editor') openEdit(player);
              else panelParam.value = tab.id;
            }}
            class="relative -mb-px inline-flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-500/50 {active
              ? 'text-zinc-100'
              : 'text-zinc-500 hover:text-zinc-300'}"
          >
            <Icon class="h-3.5 w-3.5" />
            {tab.label}
            <span
              class="absolute inset-x-1 -bottom-px h-0.5 rounded-full transition-colors {active ? 'bg-blue-500' : 'bg-transparent'}"
              aria-hidden="true"
            ></span>
          </button>
        {/if}
      {/each}
    </div>
    <div class="flex shrink-0 items-center gap-1">
      {#if isAdmin}
        <Button
          variant="secondary"
          size="icon"
          onclick={toggleGrant}
          aria-label="Grant an item to {player.name}"
          title="Mod Grant"
          aria-pressed={showGrant}
        >
          <PackagePlus class="h-3.5 w-3.5" />
        </Button>
      {/if}
      <Button variant="secondary" size="icon" onclick={() => openCoins(player)} aria-label="Coins of {player.name}" title="Coins">
        <Coins class="h-3.5 w-3.5" />
      </Button>
      {#if isAdmin}
        <Button
          variant="danger"
          size="icon"
          onclick={() => (removeTarget = player)}
          aria-label="Remove {player.name}"
          title="Remove player"
        >
          <Trash2 class="h-3.5 w-3.5" />
        </Button>
      {/if}
    </div>
  </div>

  {#if editorActive}
    <div class="mt-4">
      {@render playerForm()}
    </div>
  {:else if roundsActive}
    {@render playerRoundsPanel(player)}
  {:else if affinityActive}
    {@render playerAffinityPanel(player)}
  {:else}
    <div class="mt-4 flex flex-wrap items-center gap-2">
      <Input
        bind:value={inventorySearchText}
        oninput={commitInventorySearch}
        icon={Search}
        placeholder="Search {player.name}'s items"
        aria-label="Search inventory"
        class="w-full sm:w-64"
      />
      <span class="text-[11px] text-zinc-500">
        {inventoryTotal}
        {inventoryTotal === 1 ? 'item' : 'items'}
      </span>
    </div>

    {#if showGrant}
      <div class="mt-4 rounded-xl bg-zinc-800/20 p-4 ring-1 ring-zinc-800/60" transition:slide={{ duration: 220, easing: cubicOut }}>
        {@render grantForm()}
      </div>
    {/if}

    <div class="mt-3">
      {#if inventoryLoading}
        <div class="rounded-xl ring-1 ring-zinc-800/60" aria-hidden="true">
          <ul class="divide-y divide-zinc-800/30">
            {#each Array(3) as _, row (row)}
              <li class="flex items-start gap-2.5 px-3 py-2">
                <div class="h-8 w-8 shrink-0 rounded-lg bg-zinc-800/40 animate-pulse"></div>
                <div class="min-w-0 flex-1 space-y-1.5">
                  <div class="h-3 w-1/3 rounded bg-zinc-800/40 animate-pulse"></div>
                  <div class="h-2.5 w-1/2 rounded bg-zinc-800/40 animate-pulse"></div>
                  <div class="h-2.5 w-2/3 rounded bg-zinc-800/40 animate-pulse"></div>
                </div>
              </li>
            {/each}
          </ul>
        </div>
      {:else}
        <div class="rounded-xl ring-1 ring-zinc-800/60">
          <ul class="divide-y divide-zinc-800/30">
            {#each inventory ?? [] as item (item.id)}
              <li class="flex items-start gap-2.5 px-3 py-2 transition-colors hover:bg-zinc-800/30">
                <div
                  class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800/60 ring-1 ring-zinc-700/50"
                  title={item.rarity_name ?? titleCase(item.type)}
                >
                  {#if item.icon}
                    <Emoji value={item.icon} size="h-4 w-4" />
                  {:else if item.rarity_emoji}
                    <Emoji value={item.rarity_emoji} size="h-4 w-4" />
                  {:else}
                    <Package class="h-3.5 w-3.5 text-zinc-500" />
                  {/if}
                </div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="truncate text-xs font-semibold text-zinc-100" title={titleCase(item.name)}
                      >{itemLabel(item.name, item.level)}</span
                    >
                    {#if item.rarity_name}
                      <span
                        class="shrink-0 rounded bg-zinc-800/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
                      >
                        {item.rarity_name}
                      </span>
                    {/if}
                  </div>
                  {#if item.description}
                    <p class="mt-0.5 line-clamp-1 text-[11px] text-zinc-500" title={item.description}>{item.description}</p>
                  {/if}
                  <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
                    <span>{titleCase(item.type)}</span>
                    {#if item.element_name}<span class="truncate">· {titleCase(item.element_name)}</span>{/if}
                    {#if item.counted}<span class="tabular-nums">· ×{item.count}</span>{/if}
                    {#if item.depreciating}
                      <span class="tabular-nums" class:text-amber-400={item.remaining_uses === 0}>
                        · {item.remaining_uses}
                        {item.remaining_uses === 1 ? 'use' : 'uses'} left
                      </span>
                    {/if}
                    <span class="tabular-nums" title="Acquired {when(item.created_at)}">· {when(item.created_at)}</span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onclick={() => openRevoke(player, item)}
                  aria-label="Revoke {titleCase(item.name)} from {player.name}"
                  title="Mod Revoke"
                >
                  <PackageMinus class="h-3.5 w-3.5" />
                </Button>
              </li>
            {:else}
              <li class="px-4 py-8 text-center text-xs text-zinc-500">
                {#if inventorySearch}
                  No item in {player.name}'s bag matches "{inventorySearch}".
                {:else}
                  {player.name} holds nothing right now. Items are won in a round.
                {/if}
              </li>
            {/each}
          </ul>
          {#if inventoryTotal > 0}
            <Pagination
              page={inventoryPage}
              limit={inventoryLimit}
              total={inventoryTotal}
              onPage={value => (inventoryPage = value)}
              onLimit={value => {
                inventoryLimit = value;
                inventoryPage = 1;
              }}
            />
          {/if}
        </div>
      {/if}
    </div>
  {/if}
{/snippet}

<div class="space-y-5">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap items-center gap-2">
      <p class="text-xs text-zinc-500">
        {#if loaded}{total} {total === 1 ? 'player' : 'players'}{:else}&nbsp;{/if}
      </p>
      {#each activeFilters as chip (chip.key)}
        <button
          type="button"
          onclick={chip.clear}
          class="inline-flex items-center gap-1.5 rounded-md bg-zinc-800/60 px-2 py-1 text-[11px] font-medium text-zinc-300 ring-1 ring-zinc-700/60 transition hover:bg-zinc-800 hover:text-zinc-100"
          title="Remove this filter"
        >
          {#if chip.dot}
            <span class="h-1.5 w-1.5 shrink-0 rounded-full {chip.dot}"></span>
          {/if}
          <span class="max-w-[12rem] truncate">{chip.label}</span>
          <X class="h-3 w-3 shrink-0 text-zinc-500" />
        </button>
      {/each}
    </div>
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
                      class="cursor-pointer border-l-2 transition-colors {inventoryTarget?.id === player.id
                        ? 'border-blue-500/70 bg-blue-500/5'
                        : 'border-transparent hover:bg-zinc-800/30'}"
                      onclick={() => togglePlayer(player)}
                    >
                      <td class={td}>
                        <span class="flex w-full items-center gap-2.5 text-left">
                          <Avatar src={player.avatar_url} name={player.name} id={player.user_id} size="sm" />
                          <span class="min-w-0 leading-4">
                            <span class="block truncate text-xs font-semibold text-zinc-100">{player.name}</span>
                            <span class="block truncate font-mono text-[11px] text-zinc-500">{player.user_id}</span>
                          </span>
                        </span>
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
                        <div class="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!playerCompareTone && full}
                            onclick={event => {
                              event.stopPropagation();
                              toggleCompare(player);
                            }}
                            aria-label="Compare {player.name}"
                            title={playerCompareTone
                              ? 'Remove from comparison'
                              : full
                                ? `Compare up to ${MAX_COMPARE} players`
                                : 'Compare with this player'}
                          >
                            <GitCompareArrows class="h-3.5 w-3.5 {playerCompareTone ? toneText[playerCompareTone] : ''}" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onclick={event => {
                              event.stopPropagation();
                              togglePlayer(player);
                            }}
                            aria-label={inventoryTarget?.id === player.id ? `Close ${player.name}` : `Open ${player.name}`}
                            aria-expanded={inventoryTarget?.id === player.id}
                            title={inventoryTarget?.id === player.id ? 'Hide the player' : 'Show the player'}
                          >
                            <ChevronDown
                              class="h-4 w-4 transition-transform duration-200 {inventoryTarget?.id === player.id
                                ? 'rotate-180 text-blue-400'
                                : ''}"
                            />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    {#if inventoryTarget?.id === player.id}
                      <tr>
                        <td colspan="6" class="p-0">
                          <div
                            class="border-t border-zinc-800/40 bg-zinc-800/10 p-5"
                            transition:slide={{ duration: 220, easing: cubicOut }}
                          >
                            {@render playerPanel(player)}
                          </div>
                        </td>
                      </tr>
                    {/if}
                  {:else}
                    <tr>
                      <td colspan="6" class="px-5 py-12 text-center">
                        <p class="text-sm font-semibold text-zinc-300">{filtering ? 'No players match' : 'No players yet'}</p>
                        <p class="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
                          {filtering ? 'Try another name, id or filter.' : 'Users join themselves with /invasion register in Discord.'}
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
              <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-zinc-800/40 pt-3">
                {#each radarEntries as entry (entry.player.id)}
                  <span class="flex min-w-0 items-center gap-1.5 text-[11px] text-zinc-400" title={entry.player.name}>
                    <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current {toneText[entry.tone]}"></span>
                    <span class="truncate">{entry.player.name}</span>
                  </span>
                {/each}
              </div>
            {/if}

            <div class={radarEntries.length > 1 ? 'mt-2' : 'mt-4 border-t border-zinc-800/40 pt-3'}>
              <div class="sidebar-scroll overflow-x-auto">
                <div
                  class="grid w-max min-w-full items-center"
                  style={`grid-template-columns: max-content repeat(${Math.max(radarEntries.length, 1)}, minmax(3rem, 1fr))`}
                >
                  {#each comparisonRows as row (row.label)}
                    <span class="sticky left-0 z-10 bg-zinc-900 py-1 pr-3 text-[11px] whitespace-nowrap text-zinc-500" title={row.label}
                      >{row.label}</span
                    >
                    {#each row.values as value, i (i)}
                      <span
                        class="py-1 pl-2 text-right text-[11px] whitespace-nowrap tabular-nums {toneText[value.tone]} {value.best
                          ? 'font-semibold'
                          : value.dim
                            ? 'opacity-60'
                            : ''}"
                        title={`${row.label}: ${value.hint}`}>{value.text}</span
                      >
                    {/each}
                  {/each}
                </div>
              </div>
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
            {@render filterRow(TYPE_FILTERS, typeParam.value, setType)}
          </div>
          {#if typeParam.value !== 'user'}
            <div>
              <span class={label}>Boss kind</span>
              {@render filterRow(KIND_FILTERS, kindParam.value, setKind)}
              <p class="mt-1.5 text-[11px] leading-relaxed text-zinc-500">Only an opponent has a kind.</p>
            </div>
          {/if}
        </div>
      {/if}
    </Card>
  </div>
</div>

<FinalizeRoundModal {guildId} round={finalizeTarget} onClose={() => (finalizeTarget = null)} onDone={refreshAfterFinalize} />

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

<ConfirmModal
  show={Boolean(coinTarget)}
  title={coinDirection === 'give' ? 'Give coins' : 'Take coins'}
  confirmLabel={coinDirection === 'give' ? 'Give coins' : 'Take coins'}
  busyLabel="Saving…"
  icon={Coins}
  tone={coinDirection === 'give' ? 'primary' : 'danger'}
  busy={adjusting}
  disabled={!coinValid}
  onConfirm={saveCoins}
  onClose={() => (coinTarget = null)}
>
  <p>
    {coinDirection === 'give' ? 'Add coins to' : 'Take coins from'}
    <strong class="text-zinc-200">{coinTarget?.name}</strong>, who holds
    <strong class="text-zinc-200">{coinTarget?.coins.toLocaleString('en-US')}</strong> now. A balance can never go below zero, and the reason
    is kept in the audit log.
  </p>
  <div class="mt-3 space-y-3">
    <SegmentedControl
      value={coinDirection}
      options={COIN_DIRECTIONS}
      label="Give or take"
      onchange={value => (coinDirection = value === 'take' ? 'take' : 'give')}
    />
    <div class="grid gap-3 sm:grid-cols-[9rem_1fr]">
      <div>
        <span class={label}>Amount</span>
        <Input
          bind:value={coinAmount}
          inputmode="numeric"
          maxlength={MAX_COIN_ADJUST.toString().length}
          placeholder="0"
          aria-label="Coin amount"
          oninput={restrictTo(onlyDigits, value => (coinAmount = value))}
          disabled={adjusting}
        />
        {#if coinAmount !== '' && (Number(coinAmount) < 1 || Number(coinAmount) > MAX_COIN_ADJUST)}
          <p class="mt-1.5 text-[11px] text-red-400">1 to {MAX_COIN_ADJUST.toLocaleString('en-US')} coins.</p>
        {/if}
      </div>
      <div>
        <span class={label}>Reason</span>
        <Input bind:value={coinReason} maxlength={MAX_REASON} placeholder="Why the coins change" aria-label="Reason" disabled={adjusting} />
        {#if !coinReason.trim()}
          <p class="mt-1.5 text-[11px] text-zinc-500">A reason is required.</p>
        {/if}
      </div>
    </div>
  </div>
</ConfirmModal>

<ConfirmModal
  show={Boolean(revokeTarget)}
  title="Mod Revoke item"
  confirmLabel="Revoke item"
  busyLabel="Revoking…"
  icon={PackageMinus}
  busy={revoking}
  disabled={!revokeValid}
  onConfirm={saveRevoke}
  onClose={() => (revokeTarget = null)}
>
  <p>
    Takes copies of <strong class="text-zinc-200">{titleCase(revokeTarget?.item.name ?? '')}</strong> away from
    <strong class="text-zinc-200">{revokeTarget?.player.name}</strong>, who holds
    <strong class="text-zinc-200">{revokeTarget?.item.count ?? 0}</strong>. The reason is kept in the audit log.
  </p>
  <div class="mt-3 grid gap-3 sm:grid-cols-[9rem_1fr]">
    <div>
      <span class={label}>Quantity</span>
      <Input
        bind:value={revokeQuantity}
        inputmode="numeric"
        maxlength={2}
        placeholder="1"
        aria-label="Revoke quantity"
        oninput={restrictTo(onlyDigits, value => (revokeQuantity = value))}
        disabled={revoking}
      />
      {#if revokeQuantity !== '' && (Number(revokeQuantity) < 1 || Number(revokeQuantity) > (revokeTarget?.item.count ?? 0))}
        <p class="mt-1.5 text-[11px] text-red-400">1 to {revokeTarget?.item.count ?? 0} copies.</p>
      {/if}
    </div>
    <div>
      <span class={label}>Reason</span>
      <Input
        bind:value={revokeReason}
        maxlength={MAX_REASON}
        placeholder="Why the item is removed"
        aria-label="Reason"
        disabled={revoking}
      />
      {#if !revokeReason.trim()}
        <p class="mt-1.5 text-[11px] text-zinc-500">A reason is required.</p>
      {/if}
    </div>
  </div>
</ConfirmModal>
