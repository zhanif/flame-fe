<script lang="ts">
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import ChipPicker from '$lib/components/ChipPicker.svelte';
  import Combobox from '$lib/components/Combobox.svelte';
  import ConfirmModal from '$lib/components/ConfirmModal.svelte';
  import Emoji from '$lib/components/Emoji.svelte';
  import Input from '$lib/components/Input.svelte';
  import SaveButton from '$lib/components/SaveButton.svelte';
  import ScrollPanel from '$lib/components/ScrollPanel.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import Select from '$lib/components/Select.svelte';
  import SettingRow from '$lib/components/SettingRow.svelte';
  import { api } from '$lib/api/endpoints';
  import type {
    InvasionAffinity,
    InvasionConfig,
    InvasionEffectDomain,
    InvasionEffectTarget,
    InvasionEffectValue,
    InvasionEmoji,
    InvasionItemEffect,
    InvasionItemMeta,
    InvasionRarity,
    InvasionShopResetType,
  } from '$lib/api/endpoints';
  import AttachmentModal from '$lib/components/AttachmentModal.svelte';
  import ItemConfigSkeleton from '$lib/modules/invasion/items/ItemConfigSkeleton.svelte';
  import { itemConfigSection, type ItemConfigSection } from '$lib/modules/invasion/items/item-config';
  import {
    EFFECT_DOMAIN_LABELS,
    EFFECT_DOMAIN_ORDER,
    EFFECT_STACKING_LABELS,
    EFFECT_TYPE_LABELS,
    EFFECT_VALUE_TYPE_LABELS,
    EFFECT_VALUE_TYPE_MARKS,
  } from '$lib/modules/invasion/items/effect-labels';
  import { pageTone } from '$lib/nav';
  import { onlyDecimal, onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { toast } from '$lib/stores/toast.svelte';
  import { caps, label, toneText } from '$lib/ui';
  import { titleCase } from '$lib/utils/string';
  import { urlParam } from '$lib/utils/url-param';
  import {
    Boxes,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Coins,
    Crosshair,
    Dices,
    Flame,
    Gauge,
    Gift,
    ImageUp,
    Layers,
    Pencil,
    Plus,
    RefreshCw,
    Repeat,
    Settings2,
    ShieldOff,
    SlidersHorizontal,
    Smile,
    Sparkles,
    Timer,
    Trash2,
    X,
    Zap,
  } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { onMount, untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';

  let {
    guildId,
    isAdmin,
    meta,
    section,
    onChanged,
  }: {
    guildId: string;
    isAdmin: boolean;
    meta: InvasionItemMeta | null;
    section: ItemConfigSection;
    onChanged: (meta: InvasionItemMeta) => void;
  } = $props();

  type Kind = 'rarity' | 'affinity';

  const tone = pageTone();

  const SHOP_RESET_LABELS: Record<InvasionShopResetType, string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
    yearly: 'Yearly',
  };
  const SHOP_RESET_OPTIONS = (Object.keys(SHOP_RESET_LABELS) as InvasionShopResetType[]).map(value => ({
    value,
    label: SHOP_RESET_LABELS[value],
  }));

  type EmojiDraft = { raw: string; raw_disabled: string; discord: string; discord_disabled: string };
  const emptyEmoji = (): EmojiDraft => ({ raw: '', raw_disabled: '', discord: '', discord_disabled: '' });
  const emojiToDraft = (emoji: InvasionEmoji | null | undefined): EmojiDraft => ({
    raw: emoji?.raw ?? '',
    raw_disabled: emoji?.raw_disabled ?? '',
    discord: emoji?.discord ?? '',
    discord_disabled: emoji?.discord_disabled ?? '',
  });
  const draftToEmoji = (draft: EmojiDraft): Partial<InvasionEmoji> => ({
    raw: draft.raw.trim() || null,
    raw_disabled: draft.raw_disabled.trim() || null,
    discord: draft.discord.trim() || null,
    discord_disabled: draft.discord_disabled.trim() || null,
  });

  // The open form is the row id while editing, or `new:<kind>` while adding.
  const metaParam = urlParam('meta');

  const rarities = $derived(meta?.rarities ?? []);
  // Base elements first, then the combined ones, each alphabetical.
  const affinities = $derived(
    [...(meta?.affinities ?? [])].sort(
      (a, b) => (a.composite.length ? 1 : 0) - (b.composite.length ? 1 : 0) || a.name.localeCompare(b.name),
    ),
  );
  const effects = $derived(meta?.effects ?? []);
  const releases = $derived(meta?.releases ?? []);
  const releaseOf = (key: string | null) => (key ? (releases.find(release => release.key === key) ?? null) : null);
  const releaseOptions = $derived([
    { value: '', label: 'No release', hint: 'the technique lands plainly' },
    ...releases.map(release => ({
      value: release.key,
      label: release.name,
      hint: release.description,
      keywords: release.bases.join(' '),
    })),
  ]);
  // The reference list reads domain by domain, the order the module itself resolves an item's icon
  // with, so a reader looks up a kind of effect instead of scanning every definition in one run.
  const effectGroups = $derived(
    EFFECT_DOMAIN_ORDER.map(domain => ({ domain, rows: effects.filter(effect => effect.domain === domain) })).filter(
      group => group.rows.length > 0,
    ),
  );

  type BadgeTone =
    | 'success'
    | 'warning'
    | 'danger'
    | 'neutral'
    | 'brand'
    | 'info'
    | 'accent'
    | 'sky'
    | 'violet'
    | 'emerald'
    | 'amber'
    | 'fuchsia'
    | 'cyan'
    | 'lime'
    | 'green'
    | 'rose'
    | 'red'
    | 'orange'
    | 'teal'
    | 'blue';
  const DOMAIN_TONES: Record<InvasionEffectDomain, BadgeTone> = {
    defensive: 'sky',
    offensive: 'danger',
    recovery: 'green',
    perception: 'violet',
    amplifier: 'emerald',
    debilitator: 'amber',
    infection: 'orange',
    control: 'fuchsia',
    cleanser: 'cyan',
    denial: 'rose',
    immunity: 'lime',
    revival: 'green',
    decisive: 'brand',
  };
  const SHORT_TARGET_LABELS: Record<InvasionEffectTarget, string> = { single: 'Single', aoe: 'AoE', all: 'All' };
  const UNBOUNDED = 1_000_000_000;
  const valueText = (value: number, type: InvasionEffectValue['type']) =>
    type === 'none' ? '—' : type === 'percent' ? `${value}%` : type === 'multiplier' ? `${value}×` : value.toLocaleString();
  // An effect may take more than one measure (HP heal takes a flat amount or a share of max HP), and an
  // item picks one of them, so the default is shown for each rather than only the first. A mode such as a
  // ward carries no number at all, so it has nothing to show.
  const amountText = (value: number, type: InvasionEffectValue['type'], unit?: string) => {
    const text = valueText(value, type);
    return unit && type === 'number' ? `${text} ${unit}` : text;
  };
  const measured = (effect: InvasionItemEffect) => effect.default_values.filter(entry => entry.type !== 'none');
  const hasValue = (effect: InvasionItemEffect) => measured(effect).length > 0;
  const amountLabel = (effect: InvasionItemEffect) =>
    measured(effect)
      .map(entry => amountText(entry.value, entry.type, effect.unit))
      .join(' · ') || '—';
  const turnsLabel = (turns: number | null) =>
    turns === null ? 'Instant' : turns === 0 ? 'Permanent' : `${turns} ${turns === 1 ? 'turn' : 'turns'}`;
  // Each measure an effect accepts has its own range. A max at the sentinel means there is no practical
  // upper limit, shown as `and up` rather than a huge number.
  const rangeText = (min: number, max: number) =>
    max >= UNBOUNDED ? `${min.toLocaleString()} and up` : `${min.toLocaleString()} to ${max.toLocaleString()}`;
  const measuresLabel = (effect: InvasionItemEffect) =>
    measured(effect)
      .map(entry => `${EFFECT_VALUE_TYPE_LABELS[entry.type]} ${rangeText(entry.min, entry.max)}`)
      .join(' · ') || '—';
  const baseChips = $derived(
    affinities
      .filter(affinity => affinity.id !== editId && affinity.composite.length === 0)
      .map(affinity => ({ id: affinity.id, name: titleCase(affinity.name) })),
  );
  const affinityName = (id: string) => affinities.find(affinity => affinity.id === id)?.name ?? '?';
  // The columns shown on every rarity row, always the same five slots so they line up from one rarity to
  // the next; `value` is empty when it is left unset.
  const rarityDefaults = (row: InvasionRarity): { label: string; value: string; icon: Component }[] => [
    { label: 'Price', value: row.default_shop_price ? String(row.default_shop_price) : '', icon: Coins },
    { label: 'Stock', value: row.default_shop_stocks !== null ? String(row.default_shop_stocks) : '', icon: Boxes },
    { label: 'Restock', value: row.default_shop_reset ? SHOP_RESET_LABELS[row.default_shop_reset] : '', icon: RefreshCw },
    { label: 'Reward', value: row.default_reward_chance ? `${row.default_reward_chance}%` : '', icon: Gift },
    { label: 'Purchase cap', value: row.purchase_cap === null ? '∞' : String(row.purchase_cap), icon: Gauge },
  ];

  let mode: 'new' | 'edit' | null = $state(null);
  let editKind: Kind | null = $state(null);
  let editId: string | null = $state(null);
  let saving = $state(false);
  let removeTarget: { kind: Kind; id: string; name: string } | null = $state(null);
  let removing = $state(false);
  let syncTarget: InvasionRarity | null = $state(null);
  let syncing = $state(false);

  let emoji = $state<EmojiDraft>(emptyEmoji());

  // The Discord emoji fields upload an image instead of asking for a mention: the apply step registers it
  // on the bot and drops the mention it answers with into the field.
  let uploadField = $state<'discord' | 'discord_disabled' | null>(null);
  let uploading = $state(false);
  let uploadError = $state<string | null>(null);

  let rName = $state('');
  let rLevel = $state('1');
  let rShopPrice = $state('0');
  let rShopStocks = $state('');
  let rShopReset = $state('');
  let rRewardChance = $state('0');
  let rPurchaseCap = $state('');

  /** The rarity being edited as it is stored, so syncing applies the saved stock, not an unsaved draft. */
  const savedRarity = $derived(editKind === 'rarity' && editId ? (rarities.find(row => row.id === editId) ?? null) : null);
  const savedStockText = $derived(
    savedRarity ? (savedRarity.default_shop_stocks === null ? '' : String(savedRarity.default_shop_stocks)) : '',
  );

  // What reaching each level above the first costs, one box per level. The server tops up anything missing.
  const UPGRADE_LEVELS = [2, 3, 4, 5] as const;

  const emptyUpgradeCosts = (): string[] => UPGRADE_LEVELS.map(() => '0');

  let rUpgradeCosts = $state(emptyUpgradeCosts());

  // What using an item of the rarity costs in stamina, one box per kind of user.
  const STAMINA_SIDES = [
    { key: 'user', label: 'Member' },
    { key: 'mission', label: 'Mission' },
    { key: 'challenge', label: 'Challenge' },
    { key: 'training', label: 'Training' },
    { key: 'raid', label: 'Raid' },
  ] as const;

  type StaminaKey = (typeof STAMINA_SIDES)[number]['key'];

  const emptyStamina = (): Record<StaminaKey, string> => ({
    user: '0',
    mission: '0',
    challenge: '0',
    training: '0',
    raid: '0',
  });

  let rStamina = $state(emptyStamina());

  const staminaInput = () => ({
    user: Number(rStamina.user) || 0,
    system: {
      mission: Number(rStamina.mission) || 0,
      challenge: Number(rStamina.challenge) || 0,
      training: Number(rStamina.training) || 0,
      raid: Number(rStamina.raid) || 0,
    },
  });

  let aName = $state('');
  let aComposite: string[] = $state([]);
  let aRelease = $state('');

  // General: the config carries the alias threshold; the rest of the config is sent back untouched.
  let config = $state<InvasionConfig | null>(null);
  let threshold = $state('');
  let savingGeneral = $state(false);
  const generalDirty = $derived(config ? (Number(threshold) || 0) !== config.alias_threshold : false);

  const isOpen = (kind: Kind, id: string) => mode === 'edit' && editKind === kind && editId === id;
  const definitionName = $derived((editKind === 'rarity' ? rName : aName).trim());

  // The effects section lists code definitions; each opens to read its numbers and, for an admin, to
  // upload the emoji this server shows for it.
  let openEffect = $state<string | null>(null);
  // An effect may accept more than one measure, so its value is a deck the reader swipes through; only
  // one effect is open at a time, so one index and one track are enough.
  let valueSlide = $state(0);
  let valueTrack = $state<HTMLDivElement | null>(null);
  let effectUploadKey = $state<string | null>(null);
  let effectUploadDisabled = $state(false);
  let effectUploading = $state(false);
  let effectUploadError = $state<string | null>(null);
  const effectUploadTarget = $derived(effectUploadKey ? (effects.find(effect => effect.key === effectUploadKey) ?? null) : null);

  // The panel takes the room the window leaves under the page header instead of a guessed height, so no
  // empty band is left below the card and the effect and element sections end on the same line.
  let panelEl = $state<HTMLElement | null>(null);
  let panelHeight = $state<number | null>(null);

  function fitPanel() {
    if (!panelEl) return;
    const top = panelEl.getBoundingClientRect().top + window.scrollY;
    panelHeight = Math.max(384, Math.round(window.innerHeight - top - 20));
  }

  $effect(() => {
    const node = panelEl;
    if (!node) return;
    fitPanel();
    window.addEventListener('resize', fitPanel);
    return () => window.removeEventListener('resize', fitPanel);
  });

  onMount(async () => {
    try {
      const next = await api.invasion.config(guildId);
      config = next;
      threshold = String(next.alias_threshold);
    } catch (e: any) {
      toast('error', e.reason?.message ?? e.message ?? 'Could not load the item settings');
    }
  });

  function closeForm() {
    mode = null;
    editKind = null;
    editId = null;
    uploadField = null;
    uploadError = null;
    metaParam.value = '';
  }

  function openUpload(field: 'discord' | 'discord_disabled') {
    uploadError = null;
    uploadField = field;
  }

  function closeUpload() {
    uploadField = null;
    uploadError = null;
  }

  async function applyUpload({ dataUrl }: { dataUrl: string }) {
    const field = uploadField;
    if (!field || !definitionName) return;
    uploading = true;
    uploadError = null;
    try {
      const result = await api.invasion.uploadEmoji(guildId, {
        kind: editKind === 'rarity' ? 'rarity' : 'element',
        name: definitionName,
        disabled: field === 'discord_disabled',
        image: dataUrl,
      });
      emoji[field] = result.mention;
      let kept = false;
      let saveError: string | null = null;
      try {
        kept = await persistUpload(field, result.mention);
      } catch (e: any) {
        saveError = e.reason?.message ?? e.message ?? 'The emoji could not be saved';
      }
      uploadField = null;
      if (saveError) toast('error', `Uploaded, but ${saveError}. Save the definition to try again.`);
      else if (kept) toast('success', `Uploaded and saved as ${result.name}`);
      else toast('success', `Uploaded as ${result.name}. Save the definition to keep it.`);
    } catch (e: any) {
      uploadError = e.reason?.message ?? e.message ?? 'Could not upload the image';
    } finally {
      uploading = false;
    }
  }

  /** An existing definition is written right away, so the emoji survives a reload even if the form is
   *  abandoned. Only its own stored values go back, plus the new mention, so nothing else is saved by
   *  accident. A definition that has not been created yet has no row to write, hence the plain draft. */
  async function persistUpload(field: 'discord' | 'discord_disabled', mention: string): Promise<boolean> {
    if (mode !== 'edit' || !editId) return false;
    if (editKind === 'rarity') {
      const row = rarities.find(entry => entry.id === editId);
      if (!row) return false;
      await api.invasion.updateRarity(guildId, editId, {
        name: row.name,
        level: row.level,
        emoji: { ...row.emoji, [field]: mention },
        default_shop_price: row.default_shop_price,
        upgrade_costs: row.upgrade_costs,
        default_shop_stocks: row.default_shop_stocks,
        default_shop_reset: row.default_shop_reset,
        default_reward_chance: row.default_reward_chance,
        purchase_cap: row.purchase_cap,
        stamina_consumption: row.stamina_consumption,
      });
    } else if (editKind === 'affinity') {
      const row = affinities.find(entry => entry.id === editId);
      if (!row) return false;
      await api.invasion.updateAffinity(guildId, editId, {
        name: row.name,
        composite: row.composite,
        emoji: { ...row.emoji, [field]: mention },
        release_effect_key: row.release_effect_key,
      });
    } else {
      return false;
    }
    await refresh();
    return true;
  }

  function openEffectUpload(key: string, disabled: boolean) {
    effectUploadError = null;
    effectUploadDisabled = disabled;
    effectUploadKey = key;
  }

  // The deck snaps a slide per measure; the dots scroll it, and a swipe reports which slide landed.
  function showSlide(index: number) {
    valueSlide = index;
    valueTrack?.scrollTo({ left: index * valueTrack.clientWidth, behavior: 'smooth' });
  }

  function slideOnScroll(event: Event) {
    const track = event.currentTarget as HTMLDivElement;
    valueSlide = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
  }

  function closeEffectUpload() {
    effectUploadKey = null;
    effectUploadError = null;
  }

  async function applyEffectUpload({ dataUrl }: { dataUrl: string }) {
    const target = effectUploadTarget;
    if (!target) return;
    const field = effectUploadDisabled ? 'discord_disabled' : 'discord';
    effectUploading = true;
    effectUploadError = null;
    try {
      const uploaded = await api.invasion.uploadEmoji(guildId, {
        kind: 'effect',
        name: target.key,
        disabled: effectUploadDisabled,
        image: dataUrl,
      });
      await api.invasion.updateEffectEmoji(guildId, target.key, { [field]: uploaded.mention });
      effectUploadKey = null;
      await refresh();
      toast('success', `Uploaded and saved as ${uploaded.name}`);
    } catch (e: any) {
      effectUploadError = e.reason?.message ?? e.message ?? 'Could not upload the image';
    } finally {
      effectUploading = false;
    }
  }

  async function clearEffectEmoji(key: string, disabled: boolean) {
    try {
      await api.invasion.updateEffectEmoji(guildId, key, { [disabled ? 'discord_disabled' : 'discord']: null });
      await refresh();
      toast('success', 'Emoji removed from the bot');
    } catch (e: any) {
      toast('error', e.reason?.message ?? e.message ?? 'Could not remove the emoji');
    }
  }

  function openRarityNew() {
    mode = 'new';
    editKind = 'rarity';
    editId = null;
    rName = '';
    rLevel = String(Math.max(1, ...rarities.map(rarity => rarity.level)) + 1);
    rShopPrice = '0';
    rShopStocks = '';
    rShopReset = '';
    rRewardChance = '0';
    rPurchaseCap = '';
    rUpgradeCosts = emptyUpgradeCosts();
    rStamina = emptyStamina();
    emoji = emptyEmoji();
    metaParam.value = 'new:rarity';
  }

  function openRarity(row: InvasionRarity) {
    mode = 'edit';
    editKind = 'rarity';
    editId = row.id;
    rName = row.name;
    rLevel = String(row.level);
    rShopPrice = String(row.default_shop_price);
    rShopStocks = row.default_shop_stocks === null ? '' : String(row.default_shop_stocks);
    rShopReset = row.default_shop_reset ?? '';
    rRewardChance = String(row.default_reward_chance);
    rPurchaseCap = row.purchase_cap === null ? '' : String(row.purchase_cap);
    rUpgradeCosts = UPGRADE_LEVELS.map((_, index) => String(row.upgrade_costs?.[index] ?? 0));
    rStamina = {
      user: String(row.stamina_consumption?.user ?? 0),
      mission: String(row.stamina_consumption?.system?.mission ?? 0),
      challenge: String(row.stamina_consumption?.system?.challenge ?? 0),
      training: String(row.stamina_consumption?.system?.training ?? 0),
      raid: String(row.stamina_consumption?.system?.raid ?? 0),
    };
    emoji = emojiToDraft(row.emoji);
    metaParam.value = row.id;
  }

  function openAffinityNew() {
    mode = 'new';
    editKind = 'affinity';
    editId = null;
    aName = '';
    aComposite = [];
    aRelease = '';
    emoji = emptyEmoji();
    metaParam.value = 'new:affinity';
  }

  function openAffinity(row: InvasionAffinity) {
    mode = 'edit';
    editKind = 'affinity';
    editId = row.id;
    aName = row.name;
    aComposite = [...row.composite];
    aRelease = row.release_effect_key ?? '';
    emoji = emojiToDraft(row.emoji);
    metaParam.value = row.id;
  }

  // Moving to another section closes whatever was being edited.
  let lastSection = untrack(() => section);
  $effect(() => {
    if (section !== lastSection) {
      lastSection = section;
      if (mode) closeForm();
    }
  });

  // The address says what is open, so a reload, Back and a link open the same form.
  // Reads `meta` outside `untrack`, so the effect runs again once the definitions arrive.
  $effect(() => {
    const wanted = metaParam.value;
    const known = meta;
    untrack(() => {
      if (!known) return;
      if (!wanted) {
        if (mode) {
          mode = null;
          editKind = null;
          editId = null;
        }
        return;
      }
      if (wanted.startsWith('new:')) {
        const kind = wanted.slice(4) as Kind;
        if (isAdmin && !(mode === 'new' && editKind === kind)) {
          if (kind === 'rarity') openRarityNew();
          else if (kind === 'affinity') openAffinityNew();
        }
        return;
      }
      if (mode === 'edit' && editId === wanted) return;

      const rarity = rarities.find(row => row.id === wanted);
      if (rarity) return openRarity(rarity);
      const affinity = affinities.find(row => row.id === wanted);
      if (affinity) openAffinity(affinity);
    });
  });

  async function refresh() {
    const next = await api.invasion.itemMeta(guildId);
    onChanged(next);
  }

  async function saveGeneral() {
    if (!config || savingGeneral) return;
    savingGeneral = true;
    try {
      const next = await api.invasion.saveConfig(guildId, {
        channel_type: config.channel_type,
        channel_id: config.channel_id,
        active_tag_id: config.active_tag_id,
        player_levelling_mode: config.player_levelling_mode,
        player_level_roles: config.player_level_roles,
        participant_role_id: config.participant_role_id,
        freeze_transactions: config.freeze_transactions,
        alias_threshold: Number(threshold) || 0,
      });
      config = next;
      threshold = String(next.alias_threshold);
      toast('success', 'Saved');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      savingGeneral = false;
    }
  }

  async function save() {
    if (saving) return;
    saving = true;
    try {
      if (editKind === 'rarity') {
        const input = {
          name: rName.trim(),
          level: Number(rLevel) || 1,
          emoji: draftToEmoji(emoji),
          default_shop_price: Number(rShopPrice) || 0,
          upgrade_costs: rUpgradeCosts.map(value => Number(value) || 0),
          default_shop_stocks: rShopStocks === '' ? null : Number(rShopStocks),
          default_shop_reset: (rShopReset || null) as InvasionShopResetType | null,
          default_reward_chance: Number(rRewardChance) || 0,
          purchase_cap: rPurchaseCap === '' ? null : Number(rPurchaseCap),
          stamina_consumption: staminaInput(),
        };
        if (editId) await api.invasion.updateRarity(guildId, editId, input);
        else await api.invasion.createRarity(guildId, input);
        toast('success', editId ? 'Rarity saved' : 'Rarity added');
      } else if (editKind === 'affinity') {
        const input = {
          name: aName.trim(),
          composite: aComposite,
          emoji: draftToEmoji(emoji),
          release_effect_key: aRelease || null,
        };
        if (editId) await api.invasion.updateAffinity(guildId, editId, input);
        else await api.invasion.createAffinity(guildId, input);
        toast('success', editId ? 'Element saved' : 'Element added');
      }
      await refresh();
      closeForm();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }

  /** Copies the rarity's saved stock onto every purchasable item of it, so existing items follow the rarity. */
  async function syncStock() {
    if (!syncTarget || syncing) return;
    syncing = true;
    try {
      const { updated } = await api.invasion.syncRarityStock(guildId, syncTarget.id);
      syncTarget = null;
      await refresh();
      toast('success', 'Stock synced', `${updated} ${updated === 1 ? 'item' : 'items'} updated`);
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      syncing = false;
    }
  }

  async function remove() {
    if (!removeTarget) return;
    removing = true;
    try {
      const { kind, id } = removeTarget;
      if (kind === 'rarity') await api.invasion.removeRarity(guildId, id);
      else await api.invasion.removeAffinity(guildId, id);
      const wasOpen = editId === id;
      removeTarget = null;
      await refresh();
      if (wasOpen) closeForm();
      toast('success', 'Removed');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      removing = false;
    }
  }
</script>

{#snippet emojiFields()}
  <div class="grid gap-4 sm:grid-cols-2">
    <div>
      <span class={label}>Emoji</span>
      <Input bind:value={emoji.raw} maxlength={64} placeholder="Fill the emoji" aria-label="Emoji" />
    </div>
    <div>
      <span class={label}>Emoji (off)</span>
      <Input bind:value={emoji.raw_disabled} maxlength={64} placeholder="Fill the emoji" aria-label="Emoji disabled" />
    </div>
    {@render discordField('discord', 'Discord emoji')}
    {@render discordField('discord_disabled', 'Discord emoji (off)')}
  </div>
{/snippet}

{#snippet uploadZone(value: string, options: { title: string; hint: string; disabled?: boolean; open: () => void; clear?: () => void })}
  <div class="flex items-center gap-2">
    <button
      type="button"
      class="group flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-950/40 px-2 text-left transition hover:border-orange-500/50 hover:bg-orange-500/5 disabled:cursor-not-allowed disabled:opacity-60"
      onclick={options.open}
      disabled={options.disabled}
      title={options.hint}
      aria-label={options.title}
    >
      <span class="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md bg-zinc-800/70">
        {#if value}
          <Emoji emoji={{ raw: null, discord: value }} size="h-4 w-4" />
        {:else}
          <ImageUp class="h-3.5 w-3.5 text-zinc-500 transition group-hover:text-orange-400" />
        {/if}
      </span>
      <span class="min-w-0 flex-1 truncate text-xs {value ? 'text-zinc-300' : 'text-zinc-500 transition group-hover:text-zinc-300'}"
        >{value || 'Upload an image'}</span
      >
      <span
        class="flex h-5 shrink-0 items-center gap-1 rounded-md bg-zinc-800/70 px-1.5 text-[10px] font-semibold text-zinc-400 transition group-hover:bg-orange-500/15 group-hover:text-orange-300"
      >
        <ImageUp class="h-3 w-3" />
        {value ? 'Change' : 'Browse'}
      </span>
    </button>
    {#if value && options.clear}
      <Button variant="ghost" size="icon" onclick={options.clear} aria-label="Remove {options.title}" title="Remove">
        <X class="h-3.5 w-3.5" />
      </Button>
    {/if}
  </div>
{/snippet}

{#snippet discordField(field: 'discord' | 'discord_disabled', title: string)}
  <div>
    <span class={label}>{title}</span>
    {@render uploadZone(emoji[field], {
      title,
      hint: definitionName ? 'Upload an image in a window, see it, then apply' : 'Name it first',
      disabled: !definitionName,
      open: () => openUpload(field),
      clear: () => (emoji[field] = ''),
    })}
  </div>
{/snippet}

{#snippet effectFact(icon: Component, label: string, value: string)}
  {@const Icon = icon}
  <div class="flex items-center justify-between gap-3 py-1.5">
    <dt class="flex items-center gap-2 text-xs text-zinc-500">
      <Icon class="h-3.5 w-3.5 shrink-0" />
      {label}
    </dt>
    <dd class="min-w-0 text-right text-xs font-medium text-zinc-200">{value}</dd>
  </div>
{/snippet}

{#snippet valueDeck(effect: InvasionItemEffect)}
  {@const entries = effect.default_values}
  <div class="mb-1 overflow-hidden rounded-lg bg-zinc-900/40 ring-1 ring-zinc-800/70">
    <div class="flex items-center justify-between gap-2 px-2.5 pt-1.5">
      <span class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
        <Gauge class="h-3 w-3" />Value
      </span>
      <div class="flex items-center gap-0.5 text-[11px] text-zinc-500">
        <button
          type="button"
          class="rounded p-0.5 transition hover:bg-zinc-800/60 hover:text-zinc-200 disabled:opacity-25 disabled:hover:bg-transparent"
          onclick={() => showSlide(valueSlide - 1)}
          disabled={valueSlide === 0}
          aria-label="Show the previous default"
        >
          <ChevronLeft class="h-3 w-3" />
        </button>
        <span class="tabular-nums">Default {valueSlide + 1} of {entries.length}</span>
        <button
          type="button"
          class="rounded p-0.5 transition hover:bg-zinc-800/60 hover:text-zinc-200 disabled:opacity-25 disabled:hover:bg-transparent"
          onclick={() => showSlide(valueSlide + 1)}
          disabled={valueSlide >= entries.length - 1}
          aria-label="Show the next default"
        >
          <ChevronRight class="h-3 w-3" />
        </button>
      </div>
    </div>

    <div bind:this={valueTrack} class="no-scrollbar flex snap-x snap-mandatory overflow-x-auto" onscroll={slideOnScroll}>
      {#each entries as entry (entry.type)}
        <div class="flex w-full shrink-0 snap-center items-center gap-2 px-2.5 py-1.5">
          <span
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-800/80 font-mono text-[11px] text-zinc-400 ring-1 ring-zinc-700/60"
          >
            {EFFECT_VALUE_TYPE_MARKS[entry.type]}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[11px] font-medium leading-tight text-zinc-300">
              {EFFECT_VALUE_TYPE_LABELS[entry.type]}
            </span>
            <span class="block text-[11px] leading-tight text-zinc-500">{rangeText(entry.min, entry.max)}</span>
          </span>
          <span class="font-display text-lg font-semibold leading-none tabular-nums text-zinc-100">
            {amountText(entry.value, entry.type, effect.unit)}
          </span>
        </div>
      {/each}
    </div>

    <div class="flex gap-1 px-2.5 pb-1.5 pt-0.5">
      {#each entries as entry, index (entry.type)}
        <button
          type="button"
          class="group flex-1 py-1"
          onclick={() => showSlide(index)}
          aria-label="Show default {index + 1}: {EFFECT_VALUE_TYPE_LABELS[entry.type]}"
          aria-current={index === valueSlide}
        >
          <span
            class="block h-0.5 rounded-full transition-colors {index === valueSlide
              ? 'bg-blue-500'
              : 'bg-zinc-700 group-hover:bg-zinc-600'}"
          ></span>
        </button>
      {/each}
    </div>
  </div>
{/snippet}

{#snippet formActions(saveLabel: string, valid: boolean)}
  <div class="mt-4 flex justify-end gap-2">
    <Button variant="ghost" onclick={closeForm}>Cancel</Button>
    <Button variant="primary" onclick={save} disabled={saving || !valid}>{saving ? 'Saving…' : saveLabel}</Button>
  </div>
{/snippet}

{#snippet rarityFields()}
  <div class="mt-4">
    <div class="flex items-center gap-2">
      <Settings2 class="h-4 w-4 {toneText[tone()]}" />
      <p class="{caps} text-zinc-300">General</p>
    </div>
    <p class="mt-1 text-xs text-zinc-500">The name and level this rarity is shown with.</p>
    <div class="mt-3 grid gap-4 sm:grid-cols-2">
      <div>
        <span class={label}>Name</span>
        <Input bind:value={rName} maxlength={50} placeholder="C" aria-label="Rarity name" />
      </div>
      <div>
        <span class={label}>Level</span>
        <Input
          bind:value={rLevel}
          inputmode="numeric"
          maxlength={3}
          aria-label="Rarity level"
          oninput={restrictTo(onlyDigits, v => (rLevel = v))}
        />
      </div>
    </div>
  </div>

  <div class="mt-4 border-t border-zinc-800/40 pt-4">
    <div class="flex items-center gap-2">
      <Coins class="h-4 w-4 {toneText[tone()]}" />
      <p class="{caps} text-zinc-300">Shop defaults</p>
    </div>
    <p class="mt-1 text-xs text-zinc-500">What a new item of this rarity starts with. An item can still override them.</p>
    <div class="mt-3 grid gap-4 sm:grid-cols-2">
      <div>
        <span class={label}>Shop price</span>
        <Input
          bind:value={rShopPrice}
          inputmode="numeric"
          maxlength={9}
          aria-label="Default shop price"
          oninput={restrictTo(onlyDigits, v => (rShopPrice = v))}
        />
      </div>
      <div>
        <span class={label}>Shop stock</span>
        <Input
          bind:value={rShopStocks}
          inputmode="numeric"
          maxlength={5}
          placeholder="Unlimited"
          aria-label="Default shop stocks"
          oninput={restrictTo(onlyDigits, v => (rShopStocks = v))}
        />
        {#if isAdmin && savedRarity}
          <Button
            variant="ghost"
            size="sm"
            class="mt-2"
            disabled={rShopStocks !== savedStockText}
            title={rShopStocks !== savedStockText ? 'Save the rarity first' : 'Apply the saved stock to every item of this rarity'}
            onclick={() => (syncTarget = savedRarity)}
          >
            <RefreshCw class="h-3.5 w-3.5" />
            Sync to items
          </Button>
        {/if}
      </div>
      <div>
        <span class={label}>Restock</span>
        <Select bind:value={rShopReset} options={SHOP_RESET_OPTIONS} placeholder="Never" label="Default shop restock" class="w-full" />
      </div>
      <div>
        <span class={label}>Reward chance (%)</span>
        <Input
          bind:value={rRewardChance}
          inputmode="decimal"
          maxlength={5}
          aria-label="Default reward chance"
          oninput={restrictTo(onlyDecimal, v => (rRewardChance = v))}
        />
      </div>
    </div>
  </div>

  <div class="mt-4 border-t border-zinc-800/40 pt-4">
    <div class="flex items-center gap-2">
      <Gauge class="h-4 w-4 {toneText[tone()]}" />
      <p class="{caps} text-zinc-300">Purchase limit</p>
      {#if rPurchaseCap === '0'}<Badge tone="warning">No copies</Badge>{/if}
    </div>
    <p class="mt-1 text-xs text-zinc-500">
      How many copies of this rarity one member may buy in each item period, counted from their purchase history and checked separately from
      the shop stock.
    </p>
    <div class="mt-3 grid gap-4 sm:grid-cols-2">
      <div>
        <span class={label}>Copies per member</span>
        <Input
          bind:value={rPurchaseCap}
          inputmode="numeric"
          maxlength={3}
          placeholder="Unlimited"
          aria-label="Purchase limit"
          oninput={restrictTo(onlyDigits, v => (rPurchaseCap = v))}
        />
        <p class="mt-1.5 text-[11px] text-zinc-500">Leave it empty for no limit.</p>
      </div>
      <p class="self-end pb-2 text-[11px] leading-relaxed text-zinc-500">
        Checked against each member's purchase history, separately from the shop stock. The shop's Purchase Limits panel reads this number.
      </p>
    </div>
  </div>

  <div class="mt-4 border-t border-zinc-800/40 pt-4">
    <div class="flex items-center gap-2">
      <Sparkles class="h-4 w-4 {toneText[tone()]}" />
      <p class="{caps} text-zinc-300">Upgrade costs</p>
    </div>
    <p class="mt-1 text-xs text-zinc-500">
      What improving a technique of this rarity costs at each level, in coins. A level left at 0 is not offered for upgrade.
    </p>
    <div class="mt-3 grid gap-4 sm:grid-cols-2">
      {#each UPGRADE_LEVELS as level, index (level)}
        <div>
          <span class={label}>Level {level}</span>
          <Input
            bind:value={rUpgradeCosts[index]}
            inputmode="numeric"
            maxlength={9}
            aria-label="Cost to reach level {level}"
            oninput={restrictTo(onlyDigits, v => (rUpgradeCosts[index] = v))}
          />
        </div>
      {/each}
    </div>
  </div>

  <div class="mt-4 border-t border-zinc-800/40 pt-4">
    <div class="flex items-center gap-2">
      <Zap class="h-4 w-4 {toneText[tone()]}" />
      <p class="{caps} text-zinc-300">Stamina consumption</p>
    </div>
    <p class="mt-1 text-xs text-zinc-500">
      What using an item of this rarity costs in stamina. A member and each kind of system player can pay a different amount; 0 costs none.
    </p>
    <div class="mt-3 grid gap-4 sm:grid-cols-3">
      {#each STAMINA_SIDES as staminaSide (staminaSide.key)}
        <div>
          <span class={label}>{staminaSide.label}</span>
          <Input
            bind:value={rStamina[staminaSide.key]}
            inputmode="numeric"
            maxlength={3}
            aria-label="{staminaSide.label} stamina cost"
            oninput={restrictTo(onlyDigits, v => (rStamina[staminaSide.key] = v))}
          />
        </div>
      {/each}
    </div>
  </div>

  <div class="mt-4 border-t border-zinc-800/40 pt-4">
    <div class="flex items-center gap-2">
      <Smile class="h-4 w-4 {toneText[tone()]}" />
      <p class="{caps} text-zinc-300">Emoji</p>
    </div>
    <div class="mt-3">{@render emojiFields()}</div>
  </div>
{/snippet}

{#snippet affinityFields()}
  <div class="grid gap-4">
    <div>
      <span class={label}>Name</span>
      <Input bind:value={aName} maxlength={50} placeholder="Fire" aria-label="Element name" />
    </div>
  </div>
  <div class="mt-4 grid gap-4 sm:grid-cols-2">
    <div>
      <span class={label}>Built from</span>
      <ChipPicker
        items={baseChips}
        selected={aComposite}
        onchange={next => (aComposite = next)}
        placeholder="Add base elements..."
        label="Base elements"
      />
    </div>
    <div>
      <span class={label}>Nature release</span>
      <Combobox bind:value={aRelease} options={releaseOptions} placeholder="No release" label="Nature release" />
    </div>
  </div>
  <p class="mt-1.5 text-xs text-zinc-500">Leave it empty to make a base element. A combined element is built from base elements only.</p>
  <p class="mt-1.5 text-xs text-zinc-500">
    A landed technique of this element may put the release on an enemy instead of striking plainly: 5% at level 1, 10% at level 2, 20% at
    level 3, 30% at level 4 and 40% at level 5.
  </p>
  <div class="mt-4">{@render emojiFields()}</div>
{/snippet}

<div>
  {#if section === 'general'}
    {#if !config}
      <ItemConfigSkeleton section="general" {isAdmin} />
    {:else}
      <Card>
        <SectionTitle icon={Settings2} title={itemConfigSection('general').label} />

        <div class="mt-4">
          <div class="divide-y divide-zinc-800/40">
            <SettingRow
              title="Name & Alias Similarity Threshold"
              hint="How close a typed name must be to an item's name or alias, from 0 to 1. The default is 0.6, which forgives small typos; 0 matches exactly."
              variant="caption"
            >
              <div class="sm:flex sm:justify-end">
                <div class="w-32 sm:w-40">
                  <Input
                    bind:value={threshold}
                    inputmode="decimal"
                    maxlength={4}
                    placeholder="0.6"
                    aria-label="Name & Alias Similarity Threshold"
                    oninput={restrictTo(onlyDecimal, value => (threshold = value))}
                    disabled={!isAdmin}
                  />
                </div>
              </div>
            </SettingRow>
          </div>
        </div>

        <div class="mt-5 flex justify-end border-t border-zinc-800/40 pt-4">
          <SaveButton saving={savingGeneral} disabled={!isAdmin || !generalDirty} onclick={saveGeneral} />
        </div>
      </Card>
    {/if}
  {:else if section === 'rarity'}
    {#if !meta}
      <ItemConfigSkeleton section="rarity" {isAdmin} />
    {:else}
      <Card>
        <div class="flex items-start justify-between gap-2">
          <SectionTitle icon={Layers} title={itemConfigSection('rarity').label} />
          {#if isAdmin}
            <Button
              variant="soft"
              size="icon"
              onclick={() => (mode === 'new' && editKind === 'rarity' ? closeForm() : openRarityNew())}
              aria-label="Add rarity"
              title="Add rarity"
            >
              <Plus class="h-3.5 w-3.5" />
            </Button>
          {/if}
        </div>
        {#if mode === 'new' && editKind === 'rarity'}
          <div class="mt-4" transition:slide={{ duration: 220, easing: cubicOut }}>
            <div class="rounded-xl bg-zinc-800/20 p-3 ring-1 ring-zinc-800/60">
              <SectionTitle icon={Plus} title="Add a rarity" class="mb-3" />
              {@render rarityFields()}
              {@render formActions('Add rarity', rName.trim().length > 0)}
            </div>
          </div>
        {/if}

        <ScrollPanel class="mt-4 max-h-[calc(100vh-20rem)]" hideHint={mode !== null && editKind === 'rarity'}>
          {#if !rarities.length}
            <p class="text-xs text-zinc-500">No rarities yet. Add one to organise items by tier.</p>
          {:else}
            <div class="divide-y divide-zinc-800/40">
              {#each rarities as row (row.id)}
                {@const stats = rarityDefaults(row)}
                <div>
                  <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 py-3">
                    <div class="flex min-w-0 items-center gap-2">
                      <Emoji emoji={row.emoji} />
                      <span class="truncate text-sm font-medium text-zinc-200">{row.name}</span>
                      <Badge tone="neutral">Level {row.level}</Badge>
                    </div>
                    <div class="grid w-full grid-cols-2 gap-x-4 gap-y-1 sm:ml-auto sm:w-auto sm:grid-cols-[4rem_3rem_5rem_4rem_4rem]">
                      {#each stats as stat (stat.label)}
                        <span class="inline-flex items-center gap-1.5 whitespace-nowrap" title={stat.label}>
                          <stat.icon class="h-3.5 w-3.5 shrink-0 {stat.value ? 'text-zinc-400' : 'text-zinc-600'}" />
                          <span class="text-[11px] {stat.value ? 'text-zinc-300' : 'text-zinc-600'}">{stat.value || '-'}</span>
                        </span>
                      {/each}
                    </div>
                    {#if isAdmin}
                      <div class="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onclick={() => (isOpen('rarity', row.id) ? closeForm() : openRarity(row))}
                          aria-label="Edit {row.name}"
                        >
                          <Pencil class="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onclick={() => (removeTarget = { kind: 'rarity', id: row.id, name: row.name })}
                          aria-label="Remove {row.name}"
                        >
                          <Trash2 class="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    {/if}
                  </div>
                  {#if isOpen('rarity', row.id)}
                    <div class="border-t border-zinc-800/50 p-3" transition:slide={{ duration: 220, easing: cubicOut }}>
                      {@render rarityFields()}
                      {@render formActions('Save changes', rName.trim().length > 0)}
                    </div>
                  {/if}
                </div>
              {/each}
            </div>
          {/if}
        </ScrollPanel>
      </Card>
    {/if}
  {:else if section === 'affinity'}
    {#if !meta}
      <ItemConfigSkeleton section="affinity" {isAdmin} />
    {:else}
      <div
        bind:this={panelEl}
        class="flex min-h-[24rem] flex-col"
        style:height={panelHeight === null ? 'calc(100vh - 15.75rem)' : `${panelHeight}px`}
      >
        <Card class="flex h-full min-h-0 flex-col">
          <div class="flex items-start justify-between gap-2">
            <SectionTitle icon={Flame} title={itemConfigSection('affinity').label} />
            {#if isAdmin}
              <Button
                variant="soft"
                size="icon"
                onclick={() => (mode === 'new' && editKind === 'affinity' ? closeForm() : openAffinityNew())}
                aria-label="Add element"
                title="Add element"
              >
                <Plus class="h-3.5 w-3.5" />
              </Button>
            {/if}
          </div>

          {#if mode === 'new' && editKind === 'affinity'}
            <div class="mt-4" transition:slide={{ duration: 220, easing: cubicOut }}>
              <div class="rounded-xl bg-zinc-800/20 p-3 ring-1 ring-zinc-800/60">
                <SectionTitle icon={Plus} title="Add an element" class="mb-3" />
                {@render affinityFields()}
                {@render formActions('Add element', aName.trim().length > 0)}
              </div>
            </div>
          {/if}

          <ScrollPanel fill class="mt-4" hideHint={mode !== null && editKind === 'affinity'}>
            {#if !affinities.length}
              <p class="text-xs text-zinc-500">No elements yet. Add one to attune items to.</p>
            {:else}
              <div class="divide-y divide-zinc-800/40">
                {#each affinities as row (row.id)}
                  {@const release = releaseOf(row.release_effect_key)}
                  <div>
                    <div class="flex items-center gap-3 px-1 py-3">
                      <div class="min-w-0 flex-1">
                        <p class="flex items-center gap-2 text-sm font-medium text-zinc-200">
                          <Emoji emoji={row.emoji} />
                          <span class="truncate">{titleCase(row.name)}</span>
                        </p>
                        <p class="mt-0.5 truncate text-xs text-zinc-500">
                          {row.composite.length
                            ? `Built from ${row.composite.map(affinityName).map(titleCase).join(' + ')}`
                            : 'Base element'}
                        </p>
                        {#if release}
                          <p class="mt-0.5 truncate text-xs text-zinc-500">
                            <span class="text-zinc-400">{release.name}</span> · 5% → 40% by level · {release.description}
                          </p>
                        {/if}
                      </div>
                      {#if isAdmin}
                        <div class="flex shrink-0 gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onclick={() => (isOpen('affinity', row.id) ? closeForm() : openAffinity(row))}
                            aria-label="Edit {row.name}"
                          >
                            <Pencil class="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onclick={() => (removeTarget = { kind: 'affinity', id: row.id, name: row.name })}
                            aria-label="Remove {row.name}"
                          >
                            <Trash2 class="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      {/if}
                    </div>
                    {#if isOpen('affinity', row.id)}
                      <div class="border-t border-zinc-800/50 p-3" transition:slide={{ duration: 220, easing: cubicOut }}>
                        {@render affinityFields()}
                        {@render formActions('Save changes', aName.trim().length > 0)}
                      </div>
                    {/if}
                  </div>
                {/each}
              </div>
            {/if}
          </ScrollPanel>
        </Card>
      </div>
    {/if}
  {:else}
    {#if !meta}
      <ItemConfigSkeleton section="effect" {isAdmin} />
    {:else}
      <div
        bind:this={panelEl}
        class="flex min-h-[24rem] flex-col"
        style:height={panelHeight === null ? 'calc(100vh - 15.75rem)' : `${panelHeight}px`}
      >
        <Card class="flex h-full min-h-0 flex-col">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <SectionTitle icon={Sparkles} title={itemConfigSection('effect').label} />
                <span class="rounded-md bg-zinc-800/70 px-1.5 py-0.5 text-[11px] font-medium text-zinc-400 ring-1 ring-zinc-700/60">
                  {effects.length}
                </span>
              </div>
              <p class="mt-1 text-xs text-zinc-500">
                Built into the module and shared by every server, so their numbers reach all of them. Each server picks the emoji it shows
                for one.
              </p>
            </div>
          </div>

          <ScrollPanel fill class="mt-4">
            <div class="space-y-4 pb-1">
              {#each effectGroups as group (group.domain)}
                <section>
                  <div class="mb-1.5 flex items-center gap-2 px-1">
                    <Badge tone={DOMAIN_TONES[group.domain]}>{EFFECT_DOMAIN_LABELS[group.domain]}</Badge>
                    <span class="text-[11px] text-zinc-600">
                      {group.rows.length}
                      {group.rows.length === 1 ? 'effect' : 'effects'}
                    </span>
                    <span class="h-px flex-1 bg-zinc-800/60"></span>
                  </div>

                  <div class="divide-y divide-zinc-800/40 overflow-hidden rounded-xl bg-zinc-900/40">
                    {#each group.rows as row (row.key)}
                      {@const open = openEffect === row.key}
                      <div>
                        <button
                          type="button"
                          class="flex w-full items-center gap-2.5 px-2.5 py-2 text-left transition hover:bg-zinc-800/25"
                          onclick={() => {
                            openEffect = open ? null : row.key;
                            valueSlide = 0;
                          }}
                          aria-expanded={open}
                          aria-label="{open ? 'Hide' : 'Show'} the details of {row.name}"
                        >
                          <span
                            class="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-800/60 text-base ring-1 ring-zinc-700/50"
                          >
                            <Emoji emoji={row.emoji} size="h-5 w-5" />
                          </span>
                          <span class="min-w-0 flex-1">
                            <span class="flex items-center gap-1.5">
                              <span class="truncate text-sm font-medium text-zinc-200">{titleCase(row.name)}</span>
                              <Badge tone="neutral">{EFFECT_TYPE_LABELS[row.type]}</Badge>
                              {#if !row.default_is_cleansable}<Badge tone="warning">Not cleansable</Badge>{/if}
                            </span>
                            <span class="mt-0.5 block truncate text-xs text-zinc-500">{row.description || 'No description'}</span>
                          </span>
                          <span class="hidden shrink-0 items-center gap-2.5 text-[11px] text-zinc-500 sm:flex">
                            <span class="inline-flex items-center gap-1">
                              <Timer class="h-3 w-3" />
                              {turnsLabel(row.default_turns)}
                            </span>
                            <span class="inline-flex items-center gap-1">
                              <Dices class="h-3 w-3" />
                              {row.default_chance}%
                            </span>
                          </span>
                          <ChevronDown class="h-4 w-4 shrink-0 text-zinc-500 transition-transform {open ? 'rotate-180' : ''}" />
                        </button>

                        {#if open}
                          <div class="border-t border-zinc-800/50 p-3" transition:slide={{ duration: 220, easing: cubicOut }}>
                            <div class="rounded-xl bg-zinc-800/20 px-3 py-1 ring-1 ring-zinc-800/60">
                              {#if row.default_values.length > 1}
                                {@render valueDeck(row)}
                              {/if}
                              <dl class="grid gap-x-8 sm:grid-cols-2">
                                {#if row.default_values.length === 1 && hasValue(row)}
                                  {@render effectFact(Gauge, 'Value', amountLabel(row))}
                                {/if}
                                {@render effectFact(Timer, 'Duration', turnsLabel(row.default_turns))}
                                {@render effectFact(Dices, 'Chance', `${row.default_chance}%`)}
                                {@render effectFact(
                                  Crosshair,
                                  'Reach',
                                  `${SHORT_TARGET_LABELS[row.default_target]} · ${row.default_is_hostile ? 'Hostile' : 'Friendly'}`,
                                )}
                                {@render effectFact(Layers, 'Stacking', EFFECT_STACKING_LABELS[row.stacking_type])}
                                {@render effectFact(
                                  row.default_is_cleansable ? Sparkles : ShieldOff,
                                  'Cleanse',
                                  row.default_is_cleansable ? 'Removable' : 'Not cleansable',
                                )}
                                {#if row.default_values.length === 1 && hasValue(row)}
                                  {@render effectFact(SlidersHorizontal, 'Value range', measuresLabel(row))}
                                {/if}
                                {@render effectFact(
                                  Repeat,
                                  'Duration range',
                                  `${row.default_turn_range.min} to ${row.default_turn_range.max} turns`,
                                )}
                              </dl>
                            </div>
                            <p class="mt-1.5 text-xs text-zinc-500">
                              The ranges are the limits an item can set for this effect. Everything above them is the default a new item
                              starts with. An effect that accepts several measures offers one of them per item, so swipe its value deck to
                              read each default.
                            </p>

                            <div class="mt-4 grid gap-4 sm:grid-cols-2">
                              <div>
                                <span class={label}>Discord emoji</span>
                                {@render uploadZone(row.emoji.discord ?? '', {
                                  title: `Discord emoji for ${row.name}`,
                                  hint: 'Upload an image in a window, see it, then apply',
                                  disabled: !isAdmin,
                                  open: () => openEffectUpload(row.key, false),
                                  clear: row.emoji.discord && isAdmin ? () => clearEffectEmoji(row.key, false) : undefined,
                                })}
                              </div>
                              <div>
                                <span class={label}>Discord emoji (off)</span>
                                {@render uploadZone(row.emoji.discord_disabled ?? '', {
                                  title: `Discord emoji (off) for ${row.name}`,
                                  hint: 'Upload an image in a window, see it, then apply',
                                  disabled: !isAdmin,
                                  open: () => openEffectUpload(row.key, true),
                                  clear: row.emoji.discord_disabled && isAdmin ? () => clearEffectEmoji(row.key, true) : undefined,
                                })}
                              </div>
                            </div>
                            <p class="mt-1.5 text-xs text-zinc-500">
                              The icon this server shows for the effect in battle, registered on the bot as an application emoji named after
                              it, with _d for the off variant.
                            </p>
                          </div>
                        {/if}
                      </div>
                    {/each}
                  </div>
                </section>
              {/each}
            </div>
          </ScrollPanel>
        </Card>
      </div>
    {/if}
  {/if}
</div>

<ConfirmModal
  show={!!removeTarget}
  title="Remove {removeTarget?.name ?? 'this'}?"
  confirmLabel="Remove"
  busyLabel="Removing…"
  busy={removing}
  onConfirm={remove}
  onClose={() => (removeTarget = null)}
>
  It disappears from the item editor. One that is still in use cannot be removed until it is no longer used.
</ConfirmModal>

<ConfirmModal
  show={!!syncTarget}
  title="Sync stock to items?"
  confirmLabel="Sync stock"
  busyLabel="Syncing…"
  tone="primary"
  busy={syncing}
  onConfirm={syncStock}
  onClose={() => (syncTarget = null)}
>
  Every purchasable item of <strong>{syncTarget?.name ?? 'this rarity'}</strong> gets a stock limit of
  <strong>{syncTarget?.default_shop_stocks === null ? 'unlimited' : syncTarget?.default_shop_stocks}</strong> and its shelf is refilled to that.
  Stock limits an item set on its own are overwritten.
</ConfirmModal>

<AttachmentModal
  show={uploadField !== null}
  title={uploadField === 'discord_disabled' ? 'Upload the off variant' : 'Upload the Discord emoji'}
  hint="It is registered on the bot as an application emoji named after this {editKind === 'rarity'
    ? 'rarity'
    : 'element'}, with _d for the off variant. PNG, JPG or GIF, at most 256 KB."
  maxBytes={256 * 1024}
  busy={uploading}
  error={uploadError}
  onApply={applyUpload}
  onClose={closeUpload}
/>

<AttachmentModal
  show={effectUploadKey !== null}
  title={effectUploadDisabled ? 'Upload the off variant' : 'Upload the effect emoji'}
  hint="It is registered on the bot as an application emoji named after the effect's key, such as effect_woken_up, with _d for the off variant. PNG, JPG or GIF, at most 256 KB."
  maxBytes={256 * 1024}
  busy={effectUploading}
  error={effectUploadError}
  onApply={applyEffectUpload}
  onClose={closeEffectUpload}
/>
