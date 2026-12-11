<script lang="ts">
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import Combobox from '$lib/components/Combobox.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import ControlSkeleton from '$lib/components/ControlSkeleton.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import Emoji from '$lib/components/Emoji.svelte';
  import Input from '$lib/components/Input.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import RadarChart from '$lib/components/RadarChart.svelte';
  import RoleSelect from '$lib/components/RoleSelect.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import Select from '$lib/components/Select.svelte';
  import TableSkeleton from '$lib/components/TableSkeleton.svelte';
  import Textarea from '$lib/components/Textarea.svelte';
  import Toggle from '$lib/components/Toggle.svelte';
  import { api } from '$lib/api/endpoints';
  import {
    EFFECT_DOMAIN_ORDER,
    EFFECT_TARGET_LABELS,
    EFFECT_TYPE_LABELS,
    EFFECT_VALUE_TYPE_LABELS,
    EFFECT_VALUE_TYPE_MARKS,
    labelOptions,
  } from '$lib/modules/invasion/items/effect-labels';
  import { emojiTint } from '$lib/modules/invasion/items/emoji-tint.svelte';
  import { isBareElement } from '$lib/modules/invasion/items/item-config';
  import type {
    DiscordRole,
    InvasionEffectTarget,
    InvasionEffectValueType,
    InvasionEmoji,
    InvasionItem,
    InvasionItemEffectRef,
    InvasionItemInput,
    InvasionItemMeta,
    InvasionItemType,
    InvasionRequirement,
    InvasionShopResetType,
  } from '$lib/api/endpoints';
  import { onlyDecimal, onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { toast } from '$lib/stores/toast.svelte';
  import { caps, control, label, td, th, toneText, type Tone } from '$lib/ui';
  import { titleCase } from '$lib/utils/string';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { pageTone } from '$lib/nav';
  import {
    ChevronDown,
    ChevronUp,
    Coins,
    Crosshair,
    Eye,
    GitCompareArrows,
    Heart,
    Info,
    Pencil,
    Plus,
    Radar,
    Search,
    SlidersHorizontal,
    Swords,
    Trash2,
    Users,
    X,
    ZoomIn,
    ZoomOut,
  } from '@lucide/svelte';
  import { onMount, untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';

  let { guildId, isAdmin }: { guildId: string; isAdmin: boolean } = $props();

  // The requirement editor's own tree, so a group can hold conditions and further groups the way the
  // stored `InvasionRequirement[]` allows. `id` is only for keyed rendering, it is not sent.
  type ReqNode =
    | { id: string; kind: 'leaf'; type: 'role' | 'item'; value: string }
    | { id: string; kind: 'group'; type: 'and' | 'or'; children: ReqNode[] };
  let reqSeq = 0;
  const reqId = () => `req-${++reqSeq}`;
  const KIND_OPTIONS = [
    { value: 'role', label: 'Role' },
    { value: 'item', label: 'Item' },
  ];
  const OPERATOR_OPTIONS = [
    { id: 'and', label: 'And' },
    { id: 'or', label: 'Or' },
  ];

  const TYPE_LABELS: Record<InvasionItemType, string> = {
    consumable: 'Consumable',
    technique: 'Technique',
    tool: 'Tool',
    material: 'Material',
    relic: 'Relic',
  };
  const TYPE_OPTIONS = (Object.keys(TYPE_LABELS) as InvasionItemType[]).map(value => ({ value, label: TYPE_LABELS[value] }));
  // The target is a span like the hostile one beside it: a crosshair for a single one, a radar for an
  // area, a pair for everyone, each with the word that names it.
  const TARGET_SEGMENTS = [
    { id: 'single', label: 'Single', title: 'Single target · one fighter, the one named or the default', icon: Crosshair },
    { id: 'aoe', label: 'AoE', title: 'Area · every fighter on the side it is aimed at', icon: Radar },
    { id: 'all', label: 'All', title: 'All targets · every fighter on the side it is aimed at', icon: Users },
  ];
  // Hostile is the same span switch as the target, so the two read alike: swords for an enemy, a heart
  // for an ally, and the span itself is the toggle.
  const HOSTILE_SEGMENTS = [
    { id: 'enemy', label: 'Enemy', icon: Swords, title: 'Hits enemies' },
    { id: 'ally', label: 'Ally', icon: Heart, title: 'Hits allies' },
  ];
  // One short caption inline before each control of the effect bar, so six fields share a single row.
  const capsLabel = `${caps} text-zinc-500`;
  const RESET_OPTIONS = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' },
  ];
  // The item form is split so only one group of fields shows at a time.
  const FORM_TABS = [
    { id: 'general', label: 'General', icon: Info },
    { id: 'battle', label: 'Battle Props', icon: Swords },
    { id: 'transaction', label: 'Transaction Props', icon: Coins },
  ];
  const RARITY_TONES = ['neutral', 'info', 'emerald', 'cyan', 'sky', 'violet', 'fuchsia', 'amber', 'orange', 'red'];
  const MAX_ALIASES = 20;
  // How many items can be on the radar at once: the inspected item plus the compared ones.
  const MAX_COMPARE = 5;

  const pageParam = urlNumber('page', 1);
  const limitParam = urlNumber('limit', 10);
  // The inspected item (shown in the side panel) and the one being edited (its row expands).
  const inspectParam = urlParam('item');
  const editParam = urlParam('edit');
  const compareParam = urlParam('compare');
  // Which group of fields the open form shows (General, Battle Props, Transaction Props).
  const formParam = urlParam('form', 'general');

  // Filters. The whole list is filtered from the address, so a reload or a link keeps the same view.
  const qFilter = urlParam('q');
  const rarityFilter = urlParam('rarity');
  const elementFilter = urlParam('element');
  const typeFilter = urlParam('itype');
  const effectsFilter = urlParam('effects');
  const saleFilter = urlParam('sale');
  const rewardFilter = urlParam('reward');
  const starterFilter = urlParam('starter');
  const priceMinFilter = urlParam('pmin');
  const priceMaxFilter = urlParam('pmax');
  const powerMinFilter = urlParam('powmin');
  const powerMaxFilter = urlParam('powmax');

  let items: InvasionItem[] | null = $state(null);
  let defs: InvasionItemMeta | null = $state(null);
  let roles: DiscordRole[] = $state([]);

  let editingId: string | null = $state(null);
  let saving = $state(false);
  let removeTarget: InvasionItem | null = $state(null);
  let removing = $state(false);

  // The form, for a new item or the one being edited.
  let name = $state('');
  let key = $state('');
  let keyTouched = $state(false);
  let description = $state('');
  let rarityId = $state('');
  let itemType = $state<InvasionItemType>('consumable');
  let affinityId = $state('');
  let price = $state('0');
  let cooldown = $state('0');
  let maxUses = $state('1');
  let manaCost = $state('0');
  let accuracy = $state('100');
  let aliases: string[] = $state([]);
  let aliasInput = $state('');
  let effects: {
    key: string;
    value: string;
    value_type: InvasionEffectValueType;
    lasting_turns: string;
    target: InvasionEffectTarget;
    chance: string;
    is_hostile: boolean;
  }[] = $state([]);
  let requirementTree: ReqNode[] = $state([]);
  let purchasable = $state(false);
  let rewardable = $state(false);
  let starter = $state(false);
  let shopStocks = $state('');
  let shopStockLimit = $state('');
  let shopReset = $state('');
  let rewardChance = $state('0');
  let claimItemId = $state('');
  // What the server last stored for the shelf, so an untouched stock is left out of the payload and the
  // item keeps what is left instead of being restocked on every save.
  let savedStocks = '';

  const cell = td.replace('h-11', 'h-14');
  // Read through a function so the declared types apply: a value assigned only inside a callback is
  // narrowed to its initial `null` at the top level otherwise.
  const allItems = (): InvasionItem[] => items ?? [];
  const defsOrNull = (): InvasionItemMeta | null => defs;
  const adding = $derived(editParam.value === 'new' && !editingId);
  const rarityOf = (id: string | null) => defs?.rarities.find(rarity => rarity.id === id) ?? null;
  const affinityOf = (id: string | null) => defs?.affinities.find(affinity => affinity.id === id) ?? null;
  // The icon the item reads as, the same rule the bot uses in battle: its element's uploaded emoji, or else
  // the emoji of its highest-domain effect. The bare element ("none") is no element, so it reads as its own
  // effect even when that element has an icon. A plain character on the element does not stand in, so an
  // element that was never uploaded reads as the item's own effect. An item with neither shows no icon.
  const itemIconOf = (item: InvasionItem) => {
    const affinity = affinityOf(item.affinity_id);
    if (affinity?.emoji.discord && !isBareElement(affinity.name)) return affinity.emoji;
    let icon: InvasionEmoji | null = null;
    let rank = -1;
    for (const ref of item.effects) {
      const definition = effectOf(ref.key);
      if (!definition || (!definition.emoji.raw && !definition.emoji.discord)) continue;
      const index = EFFECT_DOMAIN_ORDER.indexOf(definition.domain);
      if (index > rank) {
        rank = index;
        icon = definition.emoji;
      }
    }
    return icon;
  };
  const effectOf = (key: string) => defs?.effects.find(effect => effect.key === key) ?? null;
  // A value type an effect does not accept is never offered; a stored one from before the guard is kept
  // visible so it is not silently changed, and the save explains what is wrong.
  const valueTypesOf = (key: string, current: InvasionEffectValueType) => {
    const values = effectOf(key)?.default_values ?? [];
    const options = labelOptions(EFFECT_VALUE_TYPE_LABELS).filter(
      option => !values.length || values.some(entry => entry.type === option.value),
    );
    if (!options.some(option => option.value === current)) options.unshift({ value: current, label: EFFECT_VALUE_TYPE_LABELS[current] });
    return options;
  };
  const valueEntryOf = (key: string, valueType: InvasionEffectValueType) => {
    const values = effectOf(key)?.default_values ?? [];
    return values.find(value => value.type === valueType) ?? values[0] ?? null;
  };
  // Each measure an effect accepts carries its own ceiling (life steal tops out at 10% while its flat value
  // has no practical limit), so the limit follows the measure the reference is written in.
  const maxValueOf = (key: string, valueType: InvasionEffectValueType): number | null => valueEntryOf(key, valueType)?.max ?? null;
  // A mode such as a ward carries no number at all, so its editor has no value field and its chip shows only
  // the length of time it lasts.
  const hasValue = (key: string) => {
    const values = effectOf(key)?.default_values ?? [];
    return !values.length || values.some(entry => entry.type !== 'none');
  };
  // What an effect's value can be measured in, written out for the mark's tooltip: a one-measure effect must
  // not look like a switch that does nothing.
  const valueTypeSupport = (key: string): string => {
    const types = (effectOf(key)?.default_values ?? []).map(entry => entry.type);
    if (!types.length) return 'Any measure';
    if (types.length === 1) return types[0] === 'none' ? 'No value' : `${EFFECT_VALUE_TYPE_LABELS[types[0]]} only`;
    const labels = types.map(type => EFFECT_VALUE_TYPE_LABELS[type]);
    return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
  };
  // Number, percent and multiplier write the same figure with a different mark in front of it, so the
  // type is the value field's own prefix: one click cycles it and the tooltip names what comes next.
  const nextValueType = (effect: { key: string; value_type: InvasionEffectValueType }) => {
    const options = valueTypesOf(effect.key, effect.value_type);
    return options[(options.findIndex(option => option.value === effect.value_type) + 1) % options.length];
  };
  const cycleValueType = (effect: { key: string; value_type: InvasionEffectValueType }) => {
    effect.value_type = nextValueType(effect).value as InvasionEffectValueType;
  };
  const turnRangeOf = (key: string): { min: number; max: number } => effectOf(key)?.default_turn_range ?? { min: 1, max: 999 };
  const outsideTurnRange = (effect: { key: string; lasting_turns: string }) => {
    const range = turnRangeOf(effect.key);
    const turns = Number(effect.lasting_turns);
    return Number.isFinite(turns) && (turns < range.min || turns > range.max);
  };

  const rarityTone = (id: string | null): 'neutral' | Tone => {
    const index = defs?.rarities.findIndex(rarity => rarity.id === id) ?? -1;
    return RARITY_TONES[Math.min(Math.max(index, 0), RARITY_TONES.length - 1)] as 'neutral' | Tone;
  };
  // In a row the rarity is a tinted word rather than a pill, so the list stays light and still reads at a glance.
  const rarityText = (id: string | null) => {
    const tone = rarityTone(id);
    return tone === 'neutral' ? 'text-zinc-400' : toneText[tone];
  };
  // The rank is written in the color of its own emoji; `rarityText` only covers the moment before that
  // color is read and the ranks the guild never gave an emoji.
  const rarityStyle = (id: string | null) => {
    const rarity = rarityOf(id);
    const tint = rarity ? emojiTint(rarity.emoji) : undefined;
    return tint ? `color: ${tint}` : '';
  };
  // An effect's value takes a meaning color: what hits an enemy reads red, what helps the user green, and a
  // polarity shift violet. The definition's own emoji keeps it recognizable on top of that.
  const effectTone = (key: string): 'red' | 'emerald' | 'violet' | 'neutral' => {
    const definition = effectOf(key);
    if (!definition) return 'neutral';
    if (definition.type === 'polarity') return 'violet';
    if (definition.type === 'buff') return 'emerald';
    if (definition.type === 'debuff') return 'red';
    return definition.default_is_hostile ? 'red' : 'emerald';
  };
  const effectColor = (key: string) => {
    const tone = effectTone(key);
    return tone === 'neutral' ? 'text-zinc-300' : toneText[tone];
  };

  const rarityOptions = $derived((defsOrNull()?.rarities ?? []).map(rarity => ({ value: rarity.id, label: rarity.name })));
  const affinityOptions = $derived(
    (defsOrNull()?.affinities ?? []).map(affinity => ({ value: affinity.id, label: titleCase(affinity.name) })),
  );
  const effectOptions = $derived((defsOrNull()?.effects ?? []).map(effect => ({ value: effect.key, label: titleCase(effect.name) })));
  // A relic is worn as an aura for the whole round, never used in a turn, so it may only carry a lasting buff.
  const relicEffectOptions = $derived(
    (defsOrNull()?.effects ?? [])
      .filter(effect => effect.type === 'buff')
      .map(effect => ({ value: effect.key, label: titleCase(effect.name) })),
  );
  const formEffectOptions = $derived(itemType === 'relic' ? relicEffectOptions : effectOptions);
  const relicMode = $derived(itemType === 'relic');
  const selectedEffects = $derived(effectsFilter.value ? effectsFilter.value.split(',').filter(Boolean) : []);
  const itemKeyOptions = $derived(
    allItems()
      .filter(item => item.id !== editingId)
      .map(item => ({ value: item.key, label: item.name })),
  );
  // What this item may evolve from: a live item that does not itself evolve from another and is not the
  // predecessor of a different item, since a chain is one step deep.
  const claimOptions = $derived(
    allItems()
      .filter(item => item.id !== editingId && !item.claim_item_id && !allItems().some(other => other.claim_item_id === item.id))
      .map(item => ({ value: item.id, label: item.name })),
  );

  // Comparison stats, worked out from the item's effects so they stay right as effects change.
  // Burst is the instant power, buff and debuff the summed buff/debuff power, and the two
  // efficiencies spread the item's normalized power over the shop price and the cooldown. An item
  // that is not sold has no cost to spend, so its cost efficiency is 0. Duration is the longest an
  // effect lasts, without units: 0 means a permanent effect, which the panel shows as infinity.
  //
  // Raw values cannot be summed across measures: a 10,000 strike next to a 5% buff would make the
  // efficiencies explode for the strike and vanish for the buff. Each effect is therefore read on a
  // 0-100 scale first: a flat number against its own ceiling, a percent against 100, a multiplier by
  // how far it moves from 1.
  const effectPoints = (ref: InvasionItemEffectRef): number => {
    const entry = valueEntryOf(ref.key, ref.value_type);
    if (!entry || ref.value_type === 'none') return 0;
    const value = Math.abs(ref.value);
    let points: number;
    if (ref.value_type === 'multiplier') {
      points =
        value >= 1
          ? entry.max > 1
            ? ((value - 1) / (entry.max - 1)) * 100
            : 0
          : entry.min < 1
            ? ((1 - value) / (1 - entry.min)) * 100
            : 0;
    } else {
      points = entry.max > 0 ? (value / entry.max) * 100 : 0;
    }
    return Math.min(100, points);
  };
  function statsOf(item: InvasionItem) {
    let burst = 0;
    let buff = 0;
    let debuff = 0;
    let turns = 0;
    let power = 0;
    for (const ref of item.effects) {
      const definition = effectOf(ref.key);
      if (!definition) continue;
      const value = Math.abs(ref.value);
      if (definition.type === 'instant') burst += value;
      else if (definition.type === 'buff') buff += value;
      else if (definition.type === 'debuff') debuff += value;
      power += effectPoints(ref);
      turns = ref.lasting_turns === 0 ? Infinity : Math.max(turns, ref.lasting_turns);
    }
    const total = burst + buff + debuff;
    return {
      burst,
      buff,
      debuff,
      total,
      turns,
      // Points per 1,000 coins and points per cooldown turn, so both read on a human scale.
      cost: item.is_purchasable ? (power * 1000) / Math.max(item.price, 1) : 0,
      cooldown: power / Math.max(item.cooldown, 1),
    };
  }

  const inspected = $derived(allItems().find(item => item.id === inspectParam.value) ?? null);
  // The comparison holds up to `MAX_COMPARE` items: the inspected item plus the ones picked with the
  // compare icon, kept in the address as a comma-separated list.
  const comparedIds = $derived(compareParam.value ? compareParam.value.split(',').filter(Boolean) : []);
  const comparedItems = $derived(
    comparedIds.map(id => allItems().find(item => item.id === id)).filter((item): item is InvasionItem => Boolean(item)),
  );

  const filtered = $derived.by(() => {
    const term = qFilter.value.trim().toLowerCase();
    const effectKeys = effectsFilter.value ? effectsFilter.value.split(',').filter(Boolean) : [];
    const minPrice = priceMinFilter.value === '' ? null : Number(priceMinFilter.value);
    const maxPrice = priceMaxFilter.value === '' ? null : Number(priceMaxFilter.value);
    const minPower = powerMinFilter.value === '' ? null : Number(powerMinFilter.value);
    const maxPower = powerMaxFilter.value === '' ? null : Number(powerMaxFilter.value);
    return allItems().filter(item => {
      if (rarityFilter.value && item.rarity_id !== rarityFilter.value) return false;
      if (elementFilter.value && item.affinity_id !== elementFilter.value) return false;
      if (typeFilter.value && item.type !== typeFilter.value) return false;
      if (effectKeys.length && !effectKeys.some(key => item.effects.some(ref => ref.key === key))) return false;
      if (saleFilter.value === '1' && !item.is_purchasable) return false;
      if (rewardFilter.value === '1' && !item.is_rewardable) return false;
      if (starterFilter.value === '1' && !item.is_starter) return false;
      if (minPrice !== null && item.price < minPrice) return false;
      if (maxPrice !== null && item.price > maxPrice) return false;
      if (minPower !== null && statsOf(item).total < minPower) return false;
      if (maxPower !== null && statsOf(item).total > maxPower) return false;
      if (term && ![item.name, item.key, ...item.aliases].join(' ').toLowerCase().includes(term)) return false;
      return true;
    });
  });

  const page = $derived(pageParam.value);
  const limit = $derived(limitParam.value);
  const matched = $derived(filtered.length);
  const total = $derived(allItems().length);
  const paged = $derived(filtered.slice((page - 1) * limit, page * limit));
  const filtering = $derived(
    Boolean(
      qFilter.value ||
      rarityFilter.value ||
      elementFilter.value ||
      typeFilter.value ||
      effectsFilter.value ||
      saleFilter.value ||
      rewardFilter.value ||
      starterFilter.value ||
      priceMinFilter.value ||
      priceMaxFilter.value ||
      powerMinFilter.value ||
      powerMaxFilter.value,
    ),
  );

  const FILTER_PARAMS = [
    qFilter,
    rarityFilter,
    elementFilter,
    typeFilter,
    effectsFilter,
    saleFilter,
    rewardFilter,
    starterFilter,
    priceMinFilter,
    priceMaxFilter,
    powerMinFilter,
    powerMaxFilter,
  ];

  function setFilter(param: { value: string }, value: string) {
    if (param.value === value) return;
    param.value = value;
    pageParam.value = 1;
  }

  function setEffects(next: string[]) {
    effectsFilter.value = next.join(',');
    pageParam.value = 1;
  }

  function toggleFilter(param: { value: string }, on: boolean) {
    param.value = on ? '1' : '';
    pageParam.value = 1;
  }

  function clearFilters() {
    for (const param of FILTER_PARAMS) param.value = '';
    pageParam.value = 1;
  }

  // The compare icon adds the row to the comparison set (the inspected item plus up to four others).
  // On the inspected row it cancels the inspection, promoting the first compared item so the panel stays.
  function toggleCompare(item: InvasionItem) {
    const ids = comparedIds;
    if (ids.includes(item.id)) {
      compareParam.value = ids.filter(id => id !== item.id).join(',');
      return;
    }
    if (inspectParam.value === item.id) {
      const [first, ...rest] = ids;
      inspectParam.value = first ?? '';
      compareParam.value = rest.join(',');
      return;
    }
    if (!inspectParam.value) {
      inspectParam.value = item.id;
      compareParam.value = '';
      return;
    }
    if (ids.length >= MAX_COMPARE - 1) return;
    compareParam.value = [...ids, item.id].join(',');
  }

  const tone = pageTone();
  // The inspected item keeps the page tone; the compared ones cycle through a fixed palette so every
  // line on the radar and every value in the table keeps the same color.
  const COMPARE_PALETTE: Tone[] = ['sky', 'violet', 'emerald', 'amber', 'fuchsia', 'cyan', 'lime'];
  const comparePalette = $derived(COMPARE_PALETTE.filter(value => value !== tone()));
  const compareEntries = $derived.by(() => {
    const entries: { id: string; item: InvasionItem; tone: Tone }[] = [];
    if (inspected) entries.push({ id: inspected.id, item: inspected, tone: tone() });
    comparedItems.forEach((item, i) => entries.push({ id: item.id, item, tone: comparePalette[i % comparePalette.length] }));
    return entries;
  });
  function compareTone(id: string): Tone | null {
    if (id === inspectParam.value) return tone();
    const index = comparedIds.indexOf(id);
    return index < 0 ? null : comparePalette[index % comparePalette.length];
  }

  const RADAR_AXES = ['Burst', 'Buff', 'Debuff', 'CD\nEfficiency', 'Cost\nEfficiency', 'Duration'];
  const radarValues = (item: InvasionItem) => {
    const stats = statsOf(item);
    return [stats.burst, stats.buff, stats.debuff, stats.cooldown, stats.cost, stats.turns];
  };

  // The radar fills itself: with two or more items each axis is scaled to the best of the shown set, so
  // the comparison owns the whole chart instead of shrinking against the whole catalog (a 15k scroll
  // next to a 76k technique). A single item has nothing to compare against, so it keeps the catalog scale.
  // The zoom steps then stretch or widen that scale on top: below 1 zooms in, above 1 zooms out.
  const RADAR_ZOOM_STEPS = [0.5, 1, 2, 4];
  let radarZoomIndex = $state(1);
  const radarZoom = $derived(RADAR_ZOOM_STEPS[radarZoomIndex]);
  const zoomRadar = (step: number) => {
    radarZoomIndex = Math.min(Math.max(radarZoomIndex + step, 0), RADAR_ZOOM_STEPS.length - 1);
  };
  const radarAxisMax = $derived.by(() => {
    const catalog = RADAR_AXES.map(() => 0);
    for (const item of allItems()) {
      radarValues(item).forEach((value, i) => {
        if (Number.isFinite(value) && value > catalog[i]) catalog[i] = value;
      });
    }
    const entries = compareEntries;
    if (entries.length < 2) return catalog.map(value => (value > 0 ? value : 1));
    const shown = entries.map(entry => radarValues(entry.item));
    const high = RADAR_AXES.map(() => 0);
    const low = RADAR_AXES.map(() => Infinity);
    for (const values of shown) {
      values.forEach((value, i) => {
        if (!Number.isFinite(value)) return;
        if (value > high[i]) high[i] = value;
        if (value < low[i]) low[i] = value;
      });
    }
    // An axis on which every shown item is equal says nothing about the comparison, so it keeps the
    // catalog scale instead of pinning every shape to the outer ring.
    return RADAR_AXES.map((_, i) => {
      const spread = high[i] > 0 && high[i] !== low[i];
      const value = spread ? high[i] : catalog[i];
      return value > 0 ? value : 1;
    });
  });
  // 5% of headroom keeps the winning dot just inside the outer ring instead of on it, and a permanent
  // effect (infinity) is skipped in the max and clamps to the ring when drawn.
  const radarMax = $derived(radarAxisMax.map(value => value * 1.05 * radarZoom));
  const radarSeries = $derived(
    compareEntries.map(entry => ({ label: entry.item.name, values: radarValues(entry.item), tone: entry.tone })),
  );

  const formatNumber = (value: number) => (Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10));

  // How an effect reference reads in a list: its value with the unit type in words stays in the tooltip,
  // the table only has room for the number, the sign of a percent/multiplier and how long it lasts.
  const effectValueText = (ref: InvasionItemEffectRef) =>
    ref.value_type === 'none'
      ? ''
      : ref.value_type === 'percent'
        ? `${formatNumber(ref.value)}%`
        : ref.value_type === 'multiplier'
          ? `×${formatNumber(ref.value)}`
          : formatNumber(ref.value);
  const effectTurnsText = (ref: InvasionItemEffectRef) => {
    const definition = effectOf(ref.key);
    if (definition && definition.type === 'instant') return '';
    // A relic's buffs last the whole round, so its clock reads as the round itself.
    return ref.lasting_turns === 0 || ref.lasting_turns >= 99999 ? '∞' : `${ref.lasting_turns}t`;
  };
  const effectSummary = (ref: InvasionItemEffectRef) => {
    const definition = effectOf(ref.key);
    const name = definition ? definition.name : ref.key;
    const unit = definition?.unit ? ` ${definition.unit}` : '';
    const lasting = effectTurnsText(ref)
      ? ref.lasting_turns === 0 || ref.lasting_turns >= 99999
        ? ' · permanent'
        : ` · ${ref.lasting_turns} ${ref.lasting_turns === 1 ? 'turn' : 'turns'}`
      : '';
    const chance = ref.chance < 100 ? ` (${ref.chance}%)` : '';
    const value = effectValueText(ref) ? `: ${effectValueText(ref)}${unit}` : definition?.unit ? `: ${definition.unit}` : '';
    return `${name}${value}${chance}${lasting} · ${EFFECT_TARGET_LABELS[ref.target]}`;
  };

  // The editor holds its fields as text, so the readout it shows is spelled from the numbers they stand
  // for, through the same sentence the table writes.
  const effectDraftSummary = (ref: (typeof effects)[number]) =>
    effectSummary({
      key: ref.key,
      value: Number(ref.value) || 0,
      value_type: ref.value_type,
      lasting_turns: Number(ref.lasting_turns) || 0,
      target: ref.target,
      chance: Number(ref.chance) || 0,
      is_hostile: ref.is_hostile,
    });

  // A broken limit is the only line this editor adds under its controls: the ceiling and the turn range
  // otherwise live in the tooltips, so a correct effect stays one row.
  const effectProblem = (ref: (typeof effects)[number]) => {
    const entry = valueEntryOf(ref.key, ref.value_type);
    const value = Number(ref.value);
    if (entry && Number.isFinite(value) && value > entry.max) return `Value is above ${entry.max.toLocaleString()}`;
    if (entry && Number.isFinite(value) && value < entry.min) return `Value is below ${entry.min.toLocaleString()}`;
    if (itemType !== 'relic' && Number(ref.lasting_turns) > 0 && outsideTurnRange(ref)) {
      const range = turnRangeOf(ref.key);
      return `Turns must be ${range.min}–${range.max}`;
    }
    return '';
  };

  function metricsOf(item: InvasionItem) {
    const stats = statsOf(item);
    return [
      { label: 'Burst', title: 'Burst power', value: formatNumber(stats.burst), raw: stats.burst },
      { label: 'Buff', title: 'Buff power', value: formatNumber(stats.buff), raw: stats.buff },
      { label: 'Debuff', title: 'Debuff power', value: formatNumber(stats.debuff), raw: stats.debuff },
      { label: 'CD-Eff', title: 'CD efficiency (points per cooldown turn)', value: formatNumber(stats.cooldown), raw: stats.cooldown },
      {
        label: 'Cost-Eff',
        title: 'Cost efficiency (points per 1,000 coins)',
        value: item.is_purchasable ? formatNumber(stats.cost) : '—',
        raw: stats.cost,
      },
      {
        label: 'Duration',
        title: 'Duration in turns',
        value: Number.isFinite(stats.turns) ? formatNumber(stats.turns) : '∞',
        raw: stats.turns,
      },
    ];
  }

  // The comparison table: one row per stat, one value per item in the entry order, with the best value
  // on each numeric row highlighted. Rarity is a name, so it has no winner.
  const comparisonRows = $derived.by(() => {
    const entries = compareEntries;
    if (!entries.length) return [];
    const rows: {
      label: string;
      title: string;
      values: { text: string; tone: Tone; best: boolean; dim: boolean }[];
    }[] = [
      {
        label: 'Rarity',
        title: 'Rarity',
        values: entries.map(entry => ({
          text: rarityOf(entry.item.rarity_id)?.name ?? '-',
          tone: entry.tone,
          best: false,
          dim: false,
        })),
      },
    ];
    metricsOf(entries[0].item).forEach((metric, i) => {
      const raws = entries.map(entry => metricsOf(entry.item)[i].raw);
      const top = Math.max(...raws);
      // A winner must stand alone: when two items tie on the top value, nothing is highlighted and
      // nothing is dimmed, so a tie looks like a tie instead of five faded numbers.
      const leaders = raws.filter(raw => raw === top).length;
      const hasLeader = entries.length > 1 && top > 0 && leaders === 1;
      rows.push({
        label: metric.label,
        title: metric.title,
        values: entries.map((entry, j) => ({
          text: metricsOf(entry.item)[i].value,
          tone: entry.tone,
          best: hasLeader && raws[j] === top,
          dim: hasLeader && raws[j] !== top,
        })),
      });
    });
    return rows;
  });

  // Any filter change sends the list back to page 1, however the change was made (a control, Back, a link).
  const filterSignature = () => FILTER_PARAMS.map(param => param.value).join('|');
  let lastFilterSignature = untrack(filterSignature);
  $effect(() => {
    const signature = filterSignature();
    if (signature === lastFilterSignature) return;
    lastFilterSignature = signature;
    if (pageParam.value !== 1) pageParam.value = 1;
  });

  // The search box and the range fields keep a local draft and commit to the address a beat later, so
  // typing does not add one history step per keystroke.
  let searchText = $state(qFilter.value);
  let priceMinText = $state(priceMinFilter.value);
  let priceMaxText = $state(priceMaxFilter.value);
  let powerMinText = $state(powerMinFilter.value);
  let powerMaxText = $state(powerMaxFilter.value);
  let committing: ReturnType<typeof setTimeout>;
  function commitFilters() {
    clearTimeout(committing);
    committing = setTimeout(() => {
      if (qFilter.value !== searchText.trim()) setFilter(qFilter, searchText.trim());
      if (priceMinFilter.value !== priceMinText.trim()) setFilter(priceMinFilter, priceMinText.trim());
      if (priceMaxFilter.value !== priceMaxText.trim()) setFilter(priceMaxFilter, priceMaxText.trim());
      if (powerMinFilter.value !== powerMinText.trim()) setFilter(powerMinFilter, powerMinText.trim());
      if (powerMaxFilter.value !== powerMaxText.trim()) setFilter(powerMaxFilter, powerMaxText.trim());
    }, 300);
  }

  // The address is the source of truth: when it changes (a link, Back), the drafts follow.
  $effect(() => {
    searchText = qFilter.value;
    priceMinText = priceMinFilter.value;
    priceMaxText = priceMaxFilter.value;
    powerMinText = powerMinFilter.value;
    powerMaxText = powerMaxFilter.value;
  });

  // Until the key is edited by hand it follows the name: "Healing Herb" gives "healing-herb".
  $effect(() => {
    if (keyTouched || editingId) return;
    key = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  });

  // The address says what is open, so a reload, Back and a link open the same form.
  $effect(() => {
    const wanted = editParam.value;
    const current = items;
    const known = defs;
    untrack(() => {
      if (!known) return;
      if (wanted === 'new') {
        if (isAdmin && !adding) openCreate();
        return;
      }
      if (!wanted) {
        if (editingId) closeForm();
        return;
      }
      const row = current?.find(item => item.id === wanted);
      if (row && editingId !== row.id) openEdit(row);
    });
  });

  onMount(async () => {
    const [itemList, itemMeta, roleList] = await Promise.allSettled([
      api.invasion.items(guildId),
      api.invasion.itemMeta(guildId),
      api.roles(guildId),
    ]);
    if (itemList.status === 'fulfilled') items = itemList.value;
    else toast('error', itemList.reason?.message ?? 'Could not load the items');
    if (itemMeta.status === 'fulfilled') defs = itemMeta.value;
    else toast('error', itemMeta.reason?.message ?? 'Could not load the item options');
    if (roleList.status === 'fulfilled') roles = roleList.value;
  });

  async function reload() {
    items = await api.invasion.items(guildId);
  }

  function openCreate() {
    editingId = null;
    name = '';
    key = '';
    keyTouched = false;
    description = '';
    rarityId = defs?.rarities[0]?.id ?? '';
    itemType = 'consumable';
    affinityId = '';
    price = '0';
    cooldown = '0';
    maxUses = '1';
    manaCost = '0';
    accuracy = '100';
    aliases = [];
    aliasInput = '';
    effects = [];
    requirementTree = [];
    purchasable = false;
    rewardable = false;
    starter = false;
    shopStocks = '';
    shopReset = '';
    rewardChance = '0';
    shopStockLimit = '';
    claimItemId = '';
    savedStocks = '';
    applyRarityDefaults();
    editParam.value = 'new';
  }

  function openEdit(item: InvasionItem) {
    editingId = item.id;
    name = item.name;
    key = item.key;
    keyTouched = true;
    description = item.description ?? '';
    rarityId = item.rarity_id ?? defs?.rarities[0]?.id ?? '';
    itemType = item.type;
    affinityId = item.affinity_id ?? '';
    price = String(item.price);
    cooldown = String(item.cooldown);
    maxUses = String(item.max_uses);
    manaCost = String(item.mana_cost);
    accuracy = String(item.accuracy);
    aliases = [...item.aliases];
    aliasInput = '';
    effects = item.effects.map(effect => ({
      key: effect.key,
      value: String(effect.value),
      value_type: effect.value_type,
      lasting_turns: String(effect.lasting_turns ?? 1),
      target: effect.target,
      chance: String(effect.chance ?? 100),
      is_hostile: effect.is_hostile,
    }));
    requirementTree = fromStored(item.requirements);
    purchasable = item.is_purchasable;
    rewardable = item.is_rewardable;
    starter = item.is_starter;
    shopStocks = item.shop_stocks === null ? '' : String(item.shop_stocks);
    shopStockLimit = item.shop_stock_limit === null ? '' : String(item.shop_stock_limit);
    shopReset = item.shop_reset_type ?? '';
    rewardChance = String(item.reward_chance);
    claimItemId = item.claim_item_id ?? '';
    savedStocks = shopStocks;
    editParam.value = item.id;
  }

  function closeForm() {
    editingId = null;
    formParam.value = 'general';
    editParam.value = '';
  }

  function toggle(item: InvasionItem) {
    if (editingId === item.id) closeForm();
    else openEdit(item);
  }

  function addAlias() {
    const alias = aliasInput.trim();
    if (!alias) return;
    if (aliases.some(existing => existing.toLowerCase() === alias.toLowerCase())) {
      aliasInput = '';
      return;
    }
    if (aliases.length >= MAX_ALIASES) {
      toast('error', `An item can have at most ${MAX_ALIASES} aliases`);
      return;
    }
    aliases = [...aliases, alias];
    aliasInput = '';
  }

  function removeAlias(index: number) {
    aliases = aliases.filter((_, i) => i !== index);
  }

  function addEffect() {
    const allowed = (defs?.effects ?? []).filter(effect => itemType !== 'relic' || effect.type === 'buff');
    const first = allowed[0];
    if (!first) return;
    effects = [...effects, effectDraft(first)];
  }

  function effectDraft(definition: InvasionItemMeta['effects'][number]) {
    const start = definition.default_values[0];
    const relic = itemType === 'relic';
    return {
      key: definition.key,
      value: String(start?.value ?? 0),
      value_type: start?.type ?? 'number',
      lasting_turns: relic ? '99999' : String(definition.default_turns ?? 1),
      target: relic ? 'single' : definition.default_target,
      chance: relic ? '100' : String(definition.default_chance),
      is_hostile: relic ? false : definition.default_is_hostile,
    };
  }

  // Reordering changes the order the effects land in, so up/down swap the two neighbours.
  function moveEffect(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= effects.length) return;
    const copy = [...effects];
    [copy[index], copy[next]] = [copy[next], copy[index]];
    effects = copy;
  }

  // The stored requirement tree holds role and item leaves plus and/or groups. The editor keeps the
  // same shape with an `id` for keyed rendering, and these two convert between them.
  function fromStored(nodes: InvasionRequirement[]): ReqNode[] {
    return nodes.map(node => {
      if (node.type === 'role') return { id: reqId(), kind: 'leaf', type: 'role', value: node.role_id };
      if (node.type === 'item') return { id: reqId(), kind: 'leaf', type: 'item', value: node.item_key };
      return { id: reqId(), kind: 'group', type: node.type, children: fromStored(node.requirements) };
    });
  }

  function toStored(nodes: ReqNode[]): InvasionRequirement[] {
    const out: InvasionRequirement[] = [];
    for (const node of nodes) {
      if (node.kind === 'leaf') {
        if (node.type === 'role') {
          if (node.value) out.push({ type: 'role', role_id: node.value });
        } else if (node.value) {
          out.push({ type: 'item', item_key: node.value });
        }
      } else {
        const children = toStored(node.children);
        if (children.length) out.push({ type: node.type, requirements: children });
      }
    }
    return out;
  }

  // A condition (role or item) or a nested group is added to the list it belongs to: the root or a group's children.
  function addCondition(list: ReqNode[]) {
    list.push({ id: reqId(), kind: 'leaf', type: 'role', value: '' });
  }

  function addGroup(list: ReqNode[]) {
    list.push({ id: reqId(), kind: 'group', type: 'or', children: [{ id: reqId(), kind: 'leaf', type: 'role', value: '' }] });
  }

  function removeNode(list: ReqNode[], index: number) {
    list.splice(index, 1);
  }

  // A starter item is handed out on registration: it is free, can never be sold or rewarded, and
  // has no requirements to meet. Turning it on clears the fields the rules forbid; turning the shop
  // off clears them too, so the payload never carries what the rules disallow.
  function chooseStarter(next: boolean) {
    starter = next;
    if (next) {
      purchasable = false;
      rewardable = false;
      price = '0';
      shopStocks = '';
      shopStockLimit = '';
      shopReset = '';
      rewardChance = '0';
      requirementTree = [];
    }
  }

  function choosePurchasable(next: boolean) {
    purchasable = next;
    // Turning it on takes the rarity's shop defaults again: the fields were cleared when it was off, so
    // the price, stock and restock should match the rarity rather than sit at zero.
    if (next) shopDefaultsFromRarity();
    else {
      price = '0';
      shopStocks = '';
      shopStockLimit = '';
      shopReset = '';
    }
  }

  // Taking a rarity's shop defaults: price, stock, restock ceiling and restock. Used when a rarity is
  // picked and when the item is made purchasable.
  function shopDefaultsFromRarity() {
    const rarity = defs?.rarities.find(row => row.id === rarityId);
    if (!rarity) return;
    price = String(rarity.default_shop_price);
    shopStocks = rarity.default_shop_stocks === null ? '' : String(rarity.default_shop_stocks);
    shopStockLimit = rarity.default_shop_stocks === null ? '' : String(rarity.default_shop_stocks);
    shopReset = rarity.default_shop_reset ?? '';
  }

  // Taking a rarity's reward chance. Used when a rarity is picked and when the item is made rewardable.
  function rewardDefaultsFromRarity() {
    const rarity = defs?.rarities.find(row => row.id === rarityId);
    if (!rarity) return;
    rewardChance = String(rarity.default_reward_chance);
  }

  function chooseRewardable(next: boolean) {
    rewardable = next;
    // Turning it on takes the rarity's reward chance again, the same way purchasable takes its shop defaults.
    if (next) rewardDefaultsFromRarity();
  }

  // Picking a rarity seeds the transaction fields from its defaults; an admin can still change them.
  function applyRarityDefaults() {
    shopDefaultsFromRarity();
    rewardDefaultsFromRarity();
  }

  const payload = (): InvasionItemInput => ({
    name: name.trim(),
    key: key.trim() || undefined,
    description: description.trim() || null,
    rarity_id: rarityId,
    type: itemType,
    affinity_id: affinityId || null,
    price: purchasable ? Number(price) || 0 : 0,
    cooldown: Number(cooldown) || 0,
    max_uses: Number(maxUses) || 1,
    mana_cost: Number(manaCost) || 0,
    accuracy: Number(accuracy) || 0,
    aliases,
    effects: effects
      .filter(effect => effect.key)
      .map(effect => ({
        key: effect.key,
        value: Number(effect.value) || 0,
        value_type: effect.value_type,
        lasting_turns: effect.lasting_turns === '' ? 1 : Number(effect.lasting_turns),
        target: effect.target,
        chance: effect.chance === '' ? 100 : Number(effect.chance),
        is_hostile: effect.is_hostile,
      })),
    requirements: starter || relicMode ? [] : toStored(requirementTree),
    is_purchasable: purchasable,
    is_rewardable: relicMode ? false : rewardable,
    is_starter: relicMode ? false : starter,
    // An untouched shelf is left out, so saving another field does not restock what players already bought.
    ...(shopStocks !== savedStocks ? { shop_stocks: purchasable && shopStocks !== '' ? Number(shopStocks) : null } : {}),
    shop_stock_limit: purchasable && shopStockLimit !== '' ? Number(shopStockLimit) : null,
    shop_reset_type: (purchasable && shopReset ? shopReset : null) as InvasionShopResetType | null,
    reward_chance: rewardable && !starter && !relicMode ? Number(rewardChance) || 0 : 0,
    claim_item_id: claimItemId || null,
  });

  async function save() {
    if (saving) return;
    saving = true;
    try {
      if (editingId) await api.invasion.updateItem(guildId, editingId, payload());
      else await api.invasion.createItem(guildId, payload());
      await reload();
      toast('success', editingId ? 'Item saved' : 'Item added');
      closeForm();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }

  async function remove() {
    if (!removeTarget) return;
    removing = true;
    try {
      await api.invasion.removeItem(guildId, removeTarget.id);
      const removedId = removeTarget.id;
      const wasOpen = editingId === removedId;
      removeTarget = null;
      await reload();
      if (wasOpen) closeForm();
      if (inspectParam.value === removedId) inspectParam.value = '';
      if (comparedIds.includes(removedId)) compareParam.value = comparedIds.filter(id => id !== removedId).join(',');
      if (paged.length === 0 && page > 1) pageParam.value = page - 1;
      toast('success', 'Item removed', 'Past transactions and owned copies keep their record of it.');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      removing = false;
    }
  }
</script>

{#snippet aliasesField()}
  <div class={label}>Aliases</div>
  <div class="{control} flex flex-wrap items-center gap-1.5 px-2 py-1" style="min-height: 2.25rem">
    {#each aliases as alias, i (alias)}
      <span class="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-xs font-medium text-zinc-300">
        {alias}
        <button
          type="button"
          class="cursor-pointer rounded p-0.5 hover:bg-black/20"
          onclick={() => removeAlias(i)}
          aria-label="Remove {alias}"
        >
          <X class="h-3 w-3" />
        </button>
      </span>
    {/each}
    <input
      bind:value={aliasInput}
      onkeydown={e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addAlias();
        }
      }}
      onblur={addAlias}
      maxlength={50}
      placeholder={aliases.length ? '' : 'Type an alias and press Enter'}
      aria-label="Alias"
      class="min-w-[8rem] flex-1 bg-transparent text-sm text-zinc-200 placeholder-zinc-500 outline-none"
    />
  </div>
  <p class="mt-1.5 text-xs text-zinc-500">Close spellings match too, as set in the settings.</p>
{/snippet}

{#snippet reqNode(node: ReqNode, list: ReqNode[], index: number)}
  {#if node.kind === 'leaf'}
    <div class="flex items-center gap-2">
      <div class="w-28 shrink-0">
        <Select
          bind:value={node.type}
          options={KIND_OPTIONS}
          label="Requirement kind"
          empty={false}
          class="w-full"
          onchange={() => (node.value = '')}
        />
      </div>
      <div class="min-w-0 flex-1">
        {#if node.type === 'role'}
          <RoleSelect {roles} bind:value={node.value} none="Pick a role" label="Required role" class="w-full" />
        {:else}
          <Select bind:value={node.value} options={itemKeyOptions} placeholder="Pick an item" label="Required item" class="w-full" />
        {/if}
      </div>
      <Button
        variant="ghost"
        size="icon"
        onclick={() => removeNode(list, index)}
        aria-label="Remove condition"
        title="Remove"
        class="shrink-0"
      >
        <Trash2 class="h-3.5 w-3.5" />
      </Button>
    </div>
  {:else}
    <div class="border-l-2 border-zinc-700/70 py-1 pl-3">
      <div class="flex items-center gap-2">
        <SegmentedControl bind:value={node.type} options={OPERATOR_OPTIONS} label="Group operator" />
        <span class="text-xs text-zinc-500">{node.type === 'and' ? 'Every condition must match' : 'Any condition can match'}</span>
        <span class="flex-1"></span>
        <Button variant="ghost" size="icon" onclick={() => removeNode(list, index)} aria-label="Remove group" title="Remove group">
          <Trash2 class="h-3.5 w-3.5" />
        </Button>
      </div>
      <div class="mt-2 space-y-2">
        {#each node.children as child, i (child.id)}
          {@render reqNode(child, node.children, i)}
        {/each}
        {#if !node.children.length}
          <p class="text-xs text-zinc-500">This group is empty. Add a condition.</p>
        {/if}
        <div class="flex items-center gap-2">
          <Button variant="ghost" size="sm" onclick={() => addCondition(node.children)}>
            <Plus class="h-3.5 w-3.5" />Condition
          </Button>
          <Button variant="ghost" size="sm" onclick={() => addGroup(node.children)}>
            <Plus class="h-3.5 w-3.5" />Group
          </Button>
        </div>
      </div>
    </div>
  {/if}
{/snippet}

{#snippet form(target: InvasionItem | null = null)}
  <div class="flex items-center justify-between gap-3 border-zinc-800/60">
    <div class="flex items-center gap-1" role="tablist" aria-label="Item form section">
      {#each FORM_TABS as tab (tab.id)}
        {@const active = formParam.value === tab.id}
        {@const Icon = tab.icon}
        <button
          type="button"
          role="tab"
          aria-selected={active}
          onclick={() => (formParam.value = tab.id)}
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
      {/each}
    </div>
    {#if target}
      <div class="flex shrink-0 items-center gap-1">
        <Button
          variant="danger"
          size="icon"
          onclick={() => (removeTarget = target)}
          aria-label="Remove {titleCase(target.name)}"
          title="Remove item"
        >
          <Trash2 class="h-3.5 w-3.5" />
        </Button>
      </div>
    {/if}
  </div>
  {#if formParam.value === 'general'}
    <div class="mt-5">
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <span class={label}>Key</span>
          <Input
            bind:value={key}
            maxlength={64}
            placeholder="item-key"
            oninput={restrictTo(
              value =>
                value
                  .toLowerCase()
                  .replace(/[^a-z0-9_-]/g, '')
                  .slice(0, 64),
              value => ((key = value), (keyTouched = true)),
            )}
            aria-label="Item key"
          />
          <p class="mt-1.5 text-xs text-zinc-500">The stable handle rewards and requirements use. Lowercase letters, digits, - or _.</p>
        </div>
        <div>
          <span class={label}>Name</span>
          <Input bind:value={name} maxlength={100} placeholder="Item name" aria-label="Item name" />
        </div>
        <div class="sm:col-span-2">
          <span class={label}>Description</span>
          <Textarea bind:value={description} rows={2} maxlength={1000} placeholder="Item description..." aria-label="Description" />
        </div>
        <div class="sm:col-span-2">{@render aliasesField()}</div>
        <div class="grid gap-4 sm:col-span-2 sm:grid-cols-3">
          <div>
            <span class={label}>Rarity</span>
            <Select
              bind:value={rarityId}
              options={rarityOptions}
              label="Rarity"
              empty={false}
              class="w-full"
              onchange={applyRarityDefaults}
            />
          </div>
          <div>
            <span class={label}>Element</span>
            <Select bind:value={affinityId} options={affinityOptions} placeholder="No element" label="Element" class="w-full" />
          </div>
          <div>
            <span class={label}>Type</span>
            <Select bind:value={itemType} options={TYPE_OPTIONS} label="Item type" empty={false} class="w-full" />
          </div>
        </div>
      </div>
    </div>
  {:else if formParam.value === 'battle'}
    <div class="mt-5">
      <div class="grid gap-4 sm:grid-cols-4">
        <div>
          <span class={label}>Mana cost</span>
          <Input
            bind:value={manaCost}
            inputmode="numeric"
            maxlength={5}
            aria-label="Mana cost"
            oninput={restrictTo(onlyDigits, v => (manaCost = v))}
          />
        </div>
        <div>
          <span class={label}>Cooldown (turns)</span>
          <Input
            bind:value={cooldown}
            inputmode="numeric"
            maxlength={4}
            aria-label="Cooldown"
            oninput={restrictTo(onlyDigits, v => (cooldown = v))}
          />
        </div>
        <div>
          <span class={label}>Max uses</span>
          <Input
            bind:value={maxUses}
            inputmode="numeric"
            maxlength={2}
            aria-label="Max uses"
            oninput={restrictTo(onlyDigits, v => (maxUses = v))}
          />
        </div>
        <div>
          <span class={label}>Accuracy (%)</span>
          <Input
            bind:value={accuracy}
            inputmode="decimal"
            maxlength={5}
            aria-label="Accuracy"
            oninput={restrictTo(onlyDecimal, v => (accuracy = v))}
          />
        </div>
        <div class="sm:col-span-4">
          <div class="flex items-center justify-between gap-3">
            <span class={label}>Effects</span>
            <Button variant="secondary" size="sm" onclick={addEffect} disabled={!formEffectOptions.length}>
              <Plus class="h-3.5 w-3.5" />Add effect
            </Button>
          </div>

          <div class="mt-3 divide-y divide-zinc-800/40">
            {#each effects as effect, i (i)}
              {@const definition = effectOf(effect.key)}
              {@const problem = effectProblem(effect)}
              <div class="py-2.5 first:pt-0 last:pb-0">
                <div class="flex items-center gap-2">
                  <span class="w-5 shrink-0 text-center text-lg leading-none" title={effectDraftSummary(effect)}>
                    {#if definition?.emoji.raw}
                      {definition.emoji.raw}
                    {:else if definition?.emoji.discord}
                      <Emoji emoji={definition.emoji} size="h-4 w-4" />
                    {:else}
                      <span class="text-xs text-zinc-600">?</span>
                    {/if}
                  </span>
                  <div class="w-full min-w-0 max-w-64">
                    <Combobox
                      bind:value={effect.key}
                      options={formEffectOptions}
                      placeholder="Search effects"
                      label="Effect"
                      class="w-full"
                      onchange={() => {
                        const next = effectOf(effect.key);
                        if (next) {
                          const draft = effectDraft(next);
                          effect.value = draft.value;
                          effect.value_type = draft.value_type;
                          effect.lasting_turns = draft.lasting_turns;
                          effect.target = draft.target;
                          effect.chance = draft.chance;
                          effect.is_hostile = draft.is_hostile;
                        }
                      }}
                    />
                  </div>
                  {#if definition}
                    <span class="shrink-0 text-[11px] {effectColor(effect.key)}">{EFFECT_TYPE_LABELS[definition.type]}</span>
                    <span class="hidden min-w-0 flex-1 truncate text-[11px] text-zinc-500 md:block" title={definition.description ?? ''}>
                      {definition.description || 'No description'}
                    </span>
                  {:else}
                    <span class="shrink-0 text-[11px] text-zinc-500">Pick an effect</span>
                  {/if}
                  <div class="ml-auto flex shrink-0 items-center gap-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === 0}
                      onclick={() => moveEffect(i, -1)}
                      aria-label="Move effect up"
                      title="Move up"
                    >
                      <ChevronUp class="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === effects.length - 1}
                      onclick={() => moveEffect(i, 1)}
                      aria-label="Move effect down"
                      title="Move down"
                    >
                      <ChevronDown class="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onclick={() => (effects = effects.filter((_, j) => j !== i))}
                      aria-label="Remove effect"
                      title="Remove"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {#if relicMode}
                  <p class="mt-1.5 pl-7 text-[11px] text-zinc-500">
                    Worn from the start of every round, always on its owner and never cleansed or shifted. Its duration, target and chance
                    are the relic's own; only a lasting buff is allowed.
                  </p>
                {:else}
                  <div class="mt-2 flex items-center gap-2.5 overflow-x-auto pl-7">
                    <SegmentedControl bind:value={effect.target} options={TARGET_SEGMENTS} label="Target" size="md" />
                    <SegmentedControl
                      value={effect.is_hostile ? 'enemy' : 'ally'}
                      options={HOSTILE_SEGMENTS}
                      label="Hostile"
                      size="md"
                      onchange={v => (effect.is_hostile = v === 'enemy')}
                    />
                    {#if hasValue(effect.key)}
                      <span class="flex items-center gap-1.5">
                        <span class={capsLabel}>Value</span>
                        <div
                          class="flex h-9 w-32 items-stretch overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950/60 transition focus-within:border-orange-500/60"
                        >
                          {#if valueTypesOf(effect.key, effect.value_type).length > 1}
                            <button
                              type="button"
                              onclick={() => cycleValueType(effect)}
                              title="{valueTypeSupport(effect.key)} · click for {nextValueType(effect).label}"
                              aria-label="Value type: {EFFECT_VALUE_TYPE_LABELS[effect.value_type]}"
                              class="w-8 shrink-0 cursor-pointer border-r border-zinc-700 text-xs font-semibold text-zinc-400 outline-none transition hover:bg-zinc-800/60 hover:text-zinc-100"
                            >
                              {EFFECT_VALUE_TYPE_MARKS[effect.value_type]}
                            </button>
                          {:else}
                            <span
                              class="flex w-8 shrink-0 items-center justify-center border-r border-zinc-700 text-xs font-semibold text-zinc-500"
                              title={valueTypeSupport(effect.key)}
                            >
                              {EFFECT_VALUE_TYPE_MARKS[effect.value_type]}
                            </span>
                          {/if}
                          <input
                            bind:value={effect.value}
                            inputmode="decimal"
                            maxlength={8}
                            aria-label="Effect value"
                            title={maxValueOf(effect.key, effect.value_type) !== null
                              ? `At most ${maxValueOf(effect.key, effect.value_type)?.toLocaleString()}`
                              : 'Effect value'}
                            oninput={restrictTo(onlyDecimal, v => (effect.value = v))}
                            class="min-w-0 flex-1 bg-transparent px-2 text-sm text-zinc-200 placeholder-zinc-500 outline-none"
                          />
                        </div>
                      </span>
                    {/if}
                    <span class="flex items-center gap-1.5">
                      <span class={capsLabel}>Turns</span>
                      <div class="w-14">
                        <Input
                          bind:value={effect.lasting_turns}
                          inputmode="numeric"
                          maxlength={3}
                          aria-label="Lasting turns"
                          title="0 keeps the effect forever · {turnRangeOf(effect.key).min}–{turnRangeOf(effect.key).max} turns"
                          oninput={restrictTo(onlyDigits, v => (effect.lasting_turns = v))}
                        />
                      </div>
                    </span>
                    <span class="flex items-center gap-1.5">
                      <span class={capsLabel}>Chance</span>
                      <div class="w-14">
                        <Input
                          bind:value={effect.chance}
                          inputmode="numeric"
                          maxlength={3}
                          aria-label="Effect chance"
                          title="Percent chance the effect lands once the item hits"
                          oninput={restrictTo(onlyDigits, v => (effect.chance = v))}
                        />
                      </div>
                    </span>
                  </div>
                {/if}

                {#if problem}
                  <p class="mt-1 pl-7 text-[11px] text-red-400">{problem}</p>
                {/if}
              </div>
            {/each}
            {#if !effects.length}
              <div class="py-4 text-center text-xs text-zinc-500">No effects yet. Add one to give this item its power.</div>
            {/if}
          </div>
        </div>
      </div>
    </div>
  {:else}
    <div class="mt-5">
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex items-start justify-between gap-3 sm:col-span-2">
          <div class="min-w-0">
            <div class={label}>Starter</div>
            <p class="text-xs text-zinc-500">
              {relicMode
                ? 'A relic is sold in the shop or granted by hand, never a starter or a reward.'
                : 'Given to a player when they register. A starter item is free.'}
            </p>
          </div>
          <Toggle on={starter} label="Starter" disabled={relicMode} onclick={() => chooseStarter(!starter)} />
        </div>
        <div class="flex items-start justify-between gap-3 sm:col-span-2">
          <div class="min-w-0">
            <div class={label}>Rewardable</div>
            <p class="text-xs text-zinc-500">
              {relicMode
                ? 'A relic is sold in the shop or granted by hand, never a reward.'
                : starter
                  ? 'A starter item is never handed out as a reward.'
                  : 'Can be awarded to players as a reward.'}
            </p>
          </div>
          <Toggle on={rewardable} label="Rewardable" disabled={starter || relicMode} onclick={() => chooseRewardable(!rewardable)} />
        </div>
        {#if rewardable && !starter && !relicMode}
          <div class="grid gap-4 sm:col-span-2 sm:grid-cols-3">
            <div>
              <span class={label}>Reward chance (%)</span>
              <Input
                bind:value={rewardChance}
                inputmode="decimal"
                maxlength={5}
                aria-label="Reward chance"
                oninput={restrictTo(onlyDecimal, v => (rewardChance = v))}
              />
              <p class="mt-1.5 text-xs text-zinc-500">Odds this item drops when a reward is rolled.</p>
            </div>
          </div>
        {/if}
        <div class="flex items-start justify-between gap-3 sm:col-span-2">
          <div class="min-w-0">
            <div class={label}>Purchasable</div>
            <p class="text-xs text-zinc-500">
              {starter ? 'A starter item is never sold.' : 'Sell it in the shop and give it a price and stock.'}
            </p>
          </div>
          <Toggle on={purchasable} label="Purchasable" disabled={starter} onclick={() => choosePurchasable(!purchasable)} />
        </div>
        {#if purchasable}
          <div class="grid gap-4 sm:col-span-2 sm:grid-cols-4">
            <div>
              <span class={label}>Price</span>
              <Input
                bind:value={price}
                inputmode="numeric"
                maxlength={9}
                aria-label="Price"
                oninput={restrictTo(onlyDigits, v => (price = v))}
              />
              {#if (Number(price) || 0) <= 0}
                <p class="mt-1.5 text-xs text-red-400">A purchasable item needs a price above 0.</p>
              {/if}
            </div>
            <div>
              <span class={label}>Stock left</span>
              <Input
                bind:value={shopStocks}
                inputmode="numeric"
                maxlength={5}
                placeholder="Unlimited"
                aria-label="Stock left"
                oninput={restrictTo(onlyDigits, v => (shopStocks = v))}
              />
            </div>
            <div>
              <span class={label}>Restock to</span>
              <Input
                bind:value={shopStockLimit}
                inputmode="numeric"
                maxlength={5}
                placeholder="No restock"
                aria-label="Restock ceiling"
                oninput={restrictTo(onlyDigits, v => (shopStockLimit = v))}
              />
              <p class="mt-1.5 text-xs text-zinc-500">The shelf refills to this on each reset.</p>
            </div>
            <div>
              <span class={label}>Restock</span>
              <Select bind:value={shopReset} options={RESET_OPTIONS} placeholder="Never" label="Shop restock" class="w-full" />
            </div>
          </div>
        {/if}
        <div class="sm:col-span-2">
          <span class={label}>Evolves from</span>
          <Select bind:value={claimItemId} options={claimOptions} placeholder="No predecessor" label="Evolves from" class="w-full" />
          <p class="mt-1.5 text-xs text-zinc-500">
            Buying this item consumes one copy of the one picked here. A chain is one step deep, and the predecessor is used up.
          </p>
        </div>
        <div class="sm:col-span-2">
          <div class="flex items-center justify-between gap-3">
            <span
              class={label}
              title="A player can use the item when at least one requirement below is met. A group combines its conditions with And or Or."
              >Requirements</span
            >
            {#if !starter}
              <div class="flex items-center gap-2">
                <Button variant="secondary" size="sm" onclick={() => addCondition(requirementTree)}>
                  <Plus class="h-3.5 w-3.5" />Condition
                </Button>
                <Button variant="secondary" size="sm" onclick={() => addGroup(requirementTree)}>
                  <Plus class="h-3.5 w-3.5" />Group
                </Button>
              </div>
            {/if}
          </div>

          {#if starter}
            <p class="text-xs text-zinc-500">A starter item is handed out at registration, so it has no requirements.</p>
          {:else}
            <div class="mt-2 rounded-xl bg-zinc-800/20 p-3 ring-1 ring-zinc-800/60">
              {#if requirementTree.length}
                <div class="space-y-2">
                  {#each requirementTree as node, i (node.id)}
                    {@render reqNode(node, requirementTree, i)}
                  {/each}
                </div>
              {:else}
                <p class="py-3 text-xs text-zinc-500">No requirements. Anyone can use this item.</p>
              {/if}
            </div>
          {/if}
        </div>
      </div>
    </div>
  {/if}

  <div class="mt-5 flex justify-end gap-2">
    <Button variant="ghost" onclick={closeForm}>Cancel</Button>
    <Button variant="primary" onclick={save} disabled={saving || !name.trim() || !rarityId || (purchasable && (Number(price) || 0) <= 0)}>
      {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add item'}
    </Button>
  </div>
{/snippet}

{#snippet effectList(item: InvasionItem, inline = false)}
  <div class={inline ? 'flex flex-wrap items-center gap-1' : 'flex flex-wrap gap-1'}>
    {#each item.effects as effect, i (i)}
      {@const definition = effectOf(effect.key)}
      <span
        class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-zinc-800/60 px-1.5 py-0.5 text-[11px] leading-4"
        title={effectSummary(effect)}
      >
        {#if definition?.emoji.raw}
          <span class="shrink-0 text-[13px] leading-none">{definition.emoji.raw}</span>
        {:else if definition?.emoji.discord}
          <Emoji emoji={definition.emoji} size="h-3.5 w-3.5" />
        {:else}
          <span class="text-[10px] text-zinc-400">{definition ? titleCase(definition.name) : titleCase(effect.key)}</span>
        {/if}
        {#if effectValueText(effect)}<span class="tabular-nums {effectColor(effect.key)}">{effectValueText(effect)}</span>{/if}
        {#if effectTurnsText(effect)}<span class="text-[10px] tabular-nums text-zinc-500">{effectTurnsText(effect)}</span>{/if}
      </span>
    {/each}
  </div>
{/snippet}

{#snippet sidePanel()}
  <Card>
    {#if inspected}
      {@const rarity = rarityOf(inspected.rarity_id)}
      {@const affinity = affinityOf(inspected.affinity_id)}
      {@const icon = itemIconOf(inspected)}
      <div class="flex items-start justify-between gap-2">
        <SectionTitle icon={Eye} title="Inspect" />
        <Button
          variant="ghost"
          size="icon"
          onclick={() => {
            inspectParam.value = '';
            compareParam.value = '';
          }}
          aria-label="Clear inspection"
          title="Clear"
        >
          <X class="h-3.5 w-3.5" />
        </Button>
      </div>

      <div class="mt-3">
        <p class="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          {#if icon}<Emoji emoji={icon} />{/if}
          <span class="truncate">{titleCase(inspected.name)}</span>
        </p>
        <p class="mt-0.5 truncate text-xs text-zinc-500">{inspected.aliases.length ? inspected.aliases.join(', ') : inspected.key}</p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          {#if rarity}<Badge tone="neutral" style={rarityStyle(rarity.id)}>{rarity.name}</Badge>{/if}
          <Badge tone="neutral">{TYPE_LABELS[inspected.type]}</Badge>
          {#if affinity}
            <Badge tone="neutral">
              <Emoji emoji={affinity.emoji} size="h-3.5 w-3.5" />
            </Badge>
          {/if}
        </div>
        {#if inspected.effects.length}
          <div class="mt-3">{@render effectList(inspected, true)}</div>
        {/if}
      </div>

      <div class="mt-4 border-t border-zinc-800/40 pt-3">
        <div class="relative flex justify-center">
          <div class="absolute right-0 top-0 z-10 flex items-center gap-0.5">
            {#if radarZoom !== 1}
              <span class="pr-0.5 text-[10px] tabular-nums text-zinc-500">{radarZoom}×</span>
            {/if}
            <Button
              variant="ghost"
              size="icon"
              disabled={radarZoomIndex === 0}
              onclick={() => zoomRadar(-1)}
              aria-label="Zoom in"
              title="Zoom in"
            >
              <ZoomIn class="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={radarZoomIndex === RADAR_ZOOM_STEPS.length - 1}
              onclick={() => zoomRadar(1)}
              aria-label="Zoom out"
              title="Zoom out"
            >
              <ZoomOut class="h-3.5 w-3.5" />
            </Button>
          </div>
          <RadarChart
            labels={RADAR_AXES}
            max={radarMax}
            series={radarSeries}
            format={value => (Number.isFinite(value) ? formatNumber(value) : '∞')}
          />
        </div>
      </div>

      {#if compareEntries.length > 1}
        <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-zinc-800/40 pt-3">
          {#each compareEntries as entry (entry.id)}
            <span class="flex min-w-0 items-center gap-1.5 text-[11px] text-zinc-400" title={entry.item.name}>
              <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current {toneText[entry.tone]}"></span>
              <span class="truncate">{entry.item.name}</span>
            </span>
          {/each}
        </div>
      {/if}

      <div class={compareEntries.length > 1 ? 'mt-2' : 'mt-4 border-t border-zinc-800/40 pt-3'}>
        <div class="sidebar-scroll overflow-x-auto">
          <div
            class="grid w-max min-w-full items-center"
            style={`grid-template-columns: max-content repeat(${compareEntries.length}, minmax(3rem, 1fr))`}
          >
            {#each comparisonRows as row (row.label)}
              <span class="sticky left-0 z-10 bg-zinc-900 py-1 pr-3 text-[11px] whitespace-nowrap text-zinc-500" title={row.title}
                >{row.label}</span
              >
              {#each row.values as value, i (i)}
                <span
                  class="py-1 pl-2 text-right text-[11px] whitespace-nowrap tabular-nums {toneText[value.tone]} {value.best
                    ? 'font-semibold'
                    : value.dim
                      ? 'opacity-60'
                      : ''}"
                  title={`${row.title}: ${value.text}`}>{value.text}</span
                >
              {/each}
            {/each}
          </div>
        </div>
      </div>

      {#if isAdmin}
        <div class="mt-4 border-t border-zinc-800/40 pt-3">
          <Button variant="soft" size="sm" class="w-full" onclick={() => toggle(inspected)}>
            <Pencil class="h-3.5 w-3.5" />{editingId === inspected.id ? 'Close editor' : 'Edit item'}
          </Button>
        </div>
      {/if}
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
        <Input bind:value={searchText} oninput={commitFilters} icon={Search} placeholder="Search items" aria-label="Search items" />

        <div>
          <span class={label}>Rarity</span>
          <Select bind:value={rarityFilter.value} options={rarityOptions} placeholder="All rarities" label="Rarity filter" class="w-full" />
        </div>
        <div>
          <span class={label}>Element</span>
          <Select
            bind:value={elementFilter.value}
            options={affinityOptions}
            placeholder="All elements"
            label="Element filter"
            class="w-full"
          />
        </div>
        <div>
          <span class={label}>Type</span>
          <Select bind:value={typeFilter.value} options={TYPE_OPTIONS} placeholder="All types" label="Type filter" class="w-full" />
        </div>
        <div>
          <span class={label}>Effects</span>
          <Combobox
            multiple
            values={selectedEffects}
            options={effectOptions}
            placeholder="All effects"
            label="Effects filter"
            class="w-full"
            onchange={next => setEffects(next ?? [])}
          />
        </div>

        <div class="border-t border-zinc-800/40 pt-3">
          <div class={label}>Availability</div>
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2 text-xs text-zinc-300">
              <span>For sale</span>
              <Toggle on={saleFilter.value === '1'} label="For sale" onclick={() => toggleFilter(saleFilter, saleFilter.value !== '1')} />
            </div>
            <div class="flex items-center justify-between gap-2 text-xs text-zinc-300">
              <span>Rewardable</span>
              <Toggle
                on={rewardFilter.value === '1'}
                label="Rewardable"
                onclick={() => toggleFilter(rewardFilter, rewardFilter.value !== '1')}
              />
            </div>
            <div class="flex items-center justify-between gap-2 text-xs text-zinc-300">
              <span>Starter</span>
              <Toggle
                on={starterFilter.value === '1'}
                label="Starter"
                onclick={() => toggleFilter(starterFilter, starterFilter.value !== '1')}
              />
            </div>
          </div>
        </div>

        <div class="border-t border-zinc-800/40 pt-3">
          <div class={label}>Price</div>
          <div class="grid grid-cols-2 gap-2">
            <Input
              bind:value={priceMinText}
              inputmode="numeric"
              maxlength={9}
              placeholder="Min"
              aria-label="Minimum price"
              oninput={restrictTo(onlyDigits, value => ((priceMinText = value), commitFilters()))}
            />
            <Input
              bind:value={priceMaxText}
              inputmode="numeric"
              maxlength={9}
              placeholder="Max"
              aria-label="Maximum price"
              oninput={restrictTo(onlyDigits, value => ((priceMaxText = value), commitFilters()))}
            />
          </div>
        </div>

        <div class="border-t border-zinc-800/40 pt-3">
          <div class={label}>Total power</div>
          <div class="grid grid-cols-2 gap-2">
            <Input
              bind:value={powerMinText}
              inputmode="numeric"
              maxlength={6}
              placeholder="Min"
              aria-label="Minimum power"
              oninput={restrictTo(onlyDigits, value => ((powerMinText = value), commitFilters()))}
            />
            <Input
              bind:value={powerMaxText}
              inputmode="numeric"
              maxlength={6}
              placeholder="Max"
              aria-label="Maximum power"
              oninput={restrictTo(onlyDigits, value => ((powerMaxText = value), commitFilters()))}
            />
          </div>
        </div>
      </div>
    {/if}
  </Card>
{/snippet}

<div class="space-y-5">
  <div class="flex items-center justify-between gap-3">
    {#if items === null}
      <div class="h-3 w-16 rounded bg-zinc-800/40 animate-pulse"></div>
    {:else}
      <p class="text-xs text-zinc-500">
        {#if filtering}{matched} of {total} {total === 1 ? 'item' : 'items'}{:else}{total} {total === 1 ? 'item' : 'items'}{/if}
      </p>
    {/if}
    <div class="flex items-center gap-2">
      {#if !defs}
        {#if isAdmin}<ControlSkeleton class="w-28" h="h-8" />{/if}
      {:else if isAdmin}
        <Button variant="primary" onclick={() => (adding ? closeForm() : openCreate())}>
          <Plus class="h-3.5 w-3.5" />Add item
        </Button>
      {/if}
    </div>
  </div>

  <div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]">
    <div>
      {#if items === null || !defs}
        <Card>
          <SectionTitle icon={SlidersHorizontal} title="Filter" />
          <div class="mt-4 space-y-3">
            <ControlSkeleton class="w-full" />
            <ControlSkeleton class="w-full" />
            <ControlSkeleton class="w-full" />
          </div>
        </Card>
      {:else}
        {@render sidePanel()}
      {/if}
    </div>

    <div class="min-w-0 space-y-5">
      {#if adding && defs}
        <div transition:slide={{ duration: 220, easing: cubicOut }}>
          <Card>
            {@render form()}
          </Card>
        </div>
      {/if}

      {#if items === null}
        <Card flush>
          <TableSkeleton
            columns={['w-16', 'flex-1', 'w-24', 'w-20', 'w-36', 'w-40', 'w-32']}
            headings={['#', 'Name', 'Mana', 'CD', 'Shop', 'Effects', '']}
            kinds={['bar', 'text', 'bar', 'bar', 'text', 'pill', 'actions']}
            rows={4}
            rowHeight="h-14"
          />
        </Card>
      {:else if items.length === 0}
        <EmptyState
          kind="modules"
          title="No items yet"
          description="Add an item to build the shop, give it to players and use it in rounds."
        />
      {:else if matched === 0}
        <EmptyState
          kind="search"
          title="No items match"
          description="No item has that name, rarity or price range. Clear the filters to see the whole catalog again."
        />
      {:else}
        <Card flush>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                  <th class="{th} w-16">#</th>
                  <th class={th}>Name</th>
                  <th class="{th} w-24" title="Mana cost">MP</th>
                  <th class="{th} w-20" title="Cooldown">CD</th>
                  <th class="{th} w-36" title="Rarity, shop price and item type">Shop</th>
                  <th class="{th} w-40">Effects</th>
                  <th class="{th} w-32"><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-800/30">
                {#each paged as item, i (item.id)}
                  {@const rarity = rarityOf(item.rarity_id)}
                  {@const icon = itemIconOf(item)}
                  {@const itemCompareTone = compareTone(item.id)}
                  {@const full = Boolean(inspected) && comparedIds.length >= MAX_COMPARE - 1}
                  <tr
                    class="border-l-2 transition-colors {isAdmin ? 'cursor-pointer' : ''} {editingId === item.id
                      ? 'border-blue-500/70 bg-blue-500/5'
                      : 'border-transparent hover:bg-zinc-800/30'}"
                    onclick={() => isAdmin && toggle(item)}
                  >
                    <td class="{cell} text-zinc-500">{(page - 1) * limit + i + 1}</td>
                    <td class={cell}>
                      <span class="block w-full">
                        <span class="flex items-center gap-2 truncate">
                          {#if icon}<Emoji emoji={icon} size="h-4 w-4" />{/if}
                          <span class="truncate text-xs font-semibold text-zinc-100">{titleCase(item.name)}</span>
                        </span>
                        <span class="block truncate text-[11px] text-zinc-500"
                          >{item.aliases.length ? item.aliases.join(', ') : item.key}</span
                        >
                      </span>
                    </td>
                    <td class="{cell} tabular-nums {item.mana_cost ? 'text-zinc-200' : 'text-zinc-500'}">{formatNumber(item.mana_cost)}</td>
                    <td class="{cell} tabular-nums {item.cooldown ? 'text-zinc-200' : 'text-zinc-500'}">{formatNumber(item.cooldown)}</td>
                    <td class={cell}>
                      <div class="flex flex-col gap-0.5">
                        <span class="flex items-center gap-1.5 text-[11px] leading-4">
                          <span class="truncate font-medium {rarityText(item.rarity_id)}" style={rarityStyle(item.rarity_id)}
                            >{rarity ? rarity.name : '-'}</span
                          >
                          {#if item.is_purchasable}
                            <span class="text-zinc-700">·</span>
                            <span class="flex items-center gap-1 tabular-nums text-zinc-300">
                              <Coins class="h-3 w-3 shrink-0 text-zinc-500" />{formatNumber(item.price)}
                            </span>
                          {/if}
                        </span>
                        <span class="text-[10px] leading-4 text-zinc-500">{TYPE_LABELS[item.type]}</span>
                      </div>
                    </td>
                    <td class={cell}>
                      {#if item.effects.length}
                        {@render effectList(item)}
                      {:else}
                        <span class="text-zinc-500">-</span>
                      {/if}
                    </td>
                    <td class="{cell} text-right">
                      <div class="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={!itemCompareTone && full}
                          onclick={event => {
                            event.stopPropagation();
                            toggleCompare(item);
                          }}
                          aria-label="Compare {titleCase(item.name)}"
                          title={inspectParam.value === item.id
                            ? 'Cancel inspection'
                            : itemCompareTone
                              ? 'Remove from comparison'
                              : full
                                ? `Compare up to ${MAX_COMPARE} items`
                                : 'Compare with this item'}
                        >
                          <GitCompareArrows class="h-3.5 w-3.5 {itemCompareTone ? toneText[itemCompareTone] : ''}" />
                        </Button>
                        {#if isAdmin}
                          <Button
                            variant="ghost"
                            size="icon"
                            onclick={event => {
                              event.stopPropagation();
                              toggle(item);
                            }}
                            aria-label={editingId === item.id ? `Close ${titleCase(item.name)}` : `Edit ${titleCase(item.name)}`}
                            aria-expanded={editingId === item.id}
                            title={editingId === item.id ? 'Close' : 'Edit'}
                          >
                            <ChevronDown
                              class="h-4 w-4 transition-transform duration-200 {editingId === item.id ? 'rotate-180 text-blue-400' : ''}"
                            />
                          </Button>
                        {/if}
                      </div>
                    </td>
                  </tr>
                  {#if isAdmin && editingId === item.id}
                    <tr>
                      <td colspan="7" class="p-0">
                        <div class="border-t border-zinc-800/40 bg-zinc-800/10 p-5" transition:slide={{ duration: 220, easing: cubicOut }}>
                          {@render form(item)}
                        </div>
                      </td>
                    </tr>
                  {/if}
                {/each}
              </tbody>
            </table>
          </div>

          <Pagination
            {page}
            {limit}
            total={matched}
            onPage={next => (pageParam.value = next)}
            onLimit={next => {
              limitParam.value = next;
              pageParam.value = 1;
            }}
          />
        </Card>
      {/if}
    </div>
  </div>
</div>

<ConfirmModal
  show={!!removeTarget}
  title="Remove {removeTarget?.name ?? 'this item'}?"
  confirmLabel="Remove"
  busyLabel="Removing…"
  busy={removing}
  onConfirm={remove}
  onClose={() => (removeTarget = null)}
>
  The item leaves the shop and the editor. Past transactions and copies players already own keep their record of it, and the key stays
  taken.
</ConfirmModal>
