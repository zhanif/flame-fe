import type {
  InvasionEffectDomain,
  InvasionEffectStacking,
  InvasionEffectTarget,
  InvasionEffectType,
  InvasionEffectValueType,
} from '$lib/api/endpoints';

/** Human labels for the effect's fixed enums, shared by the effect reference list and the item's effect editor. */
export const EFFECT_TYPE_LABELS: Record<InvasionEffectType, string> = {
  instant_self: 'Instant (Self)',
  instant_target: 'Instant (Target)',
  buff: 'Buff',
  debuff: 'Debuff',
  polarity: 'Polarity',
};

export const EFFECT_DOMAIN_LABELS: Record<InvasionEffectDomain, string> = {
  defensive: 'Defensive',
  offensive: 'Offensive',
  recovery: 'Recovery',
  perception: 'Perception',
  amplifier: 'Amplifier',
  debilitator: 'Debilitator',
  infection: 'Infection',
  control: 'Control',
  cleanser: 'Cleanser',
  denial: 'Denial',
  immunity: 'Immunity',
  revival: 'Revival',
  decisive: 'Decisive',
};

export const EFFECT_STACKING_LABELS: Record<InvasionEffectStacking, string> = {
  separate: 'Separate',
  refresh: 'Refresh',
  replace: 'Replace',
  increase: 'Increase',
  increase_entity_reset: 'Increase, then reset',
  ignore: 'Ignore a second one',
};

export const EFFECT_TARGET_LABELS: Record<InvasionEffectTarget, string> = {
  single: 'Single target',
  aoe: 'Area (AoE)',
  all: 'All targets',
};

export const EFFECT_VALUE_TYPE_LABELS: Record<InvasionEffectValueType, string> = {
  number: 'Number',
  percent: 'Percent',
  multiplier: 'Multiplier',
  none: 'No value',
};

/** The one-character mark a value type is read by, beside its input or in a measure chip. */
export const EFFECT_VALUE_TYPE_MARKS: Record<InvasionEffectValueType, string> = {
  number: '#',
  percent: '%',
  multiplier: '×',
  none: '—',
};

/** The severity order an item's icon follows when it has no element: its highest-domain effect wins, so a
 *  spear that also shields still reads as a spear. Same order the bot resolves its battle icon with. */
export const EFFECT_DOMAIN_ORDER: InvasionEffectDomain[] = [
  'defensive',
  'offensive',
  'recovery',
  'perception',
  'amplifier',
  'debilitator',
  'infection',
  'control',
  'cleanser',
  'denial',
  'immunity',
  'revival',
  'decisive',
];

/** Turns a label record into the `{ value, label }` options a select wants. */
export function labelOptions<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map(value => ({ value, label: labels[value] }));
}
