import { Coins, Gauge, Server, Swords, Trophy } from '@lucide/svelte';
import type { Component } from 'svelte';
import { ITEM_CONFIG_SECTIONS, type ItemConfigSection } from '$lib/modules/invasion/items/item-config';

/** The sections of the Invasion settings, after which the left column is built and which one the address
 *  (`?section=...`) opens. The item sections carry the `items-` prefix so they cannot collide with it. */
export type SettingsSection =
  | 'general'
  | 'items-general'
  | 'items-rarity'
  | 'items-affinity'
  | 'items-effect'
  | 'players'
  | 'ranks'
  | 'combat'
  | 'ownership'
  | 'tournament';

export interface SettingsNavItem {
  id: SettingsSection;
  label: string;
  icon: Component<any>;
}

export type SettingsNavEntry = ({ kind: 'link' } & SettingsNavItem) | { kind: 'group'; label: string; items: SettingsNavItem[] };

/** The left column: one plain link, then the groups whose heading names the concept they hold. */
export const SETTINGS_NAV: SettingsNavEntry[] = [
  { kind: 'link', id: 'general', label: 'General', icon: Server },
  {
    kind: 'group',
    label: 'Items',
    items: ITEM_CONFIG_SECTIONS.map(section => ({
      id: `items-${section.id}` as SettingsSection,
      label: section.label,
      icon: section.icon,
    })),
  },
  {
    kind: 'group',
    label: 'Players',
    items: [
      { id: 'players', label: 'Levelling', icon: Gauge },
      { id: 'ranks', label: 'System ranks', icon: Trophy },
      { id: 'combat', label: 'Combat', icon: Swords },
      { id: 'ownership', label: 'Ownership', icon: Coins },
    ],
  },
  {
    kind: 'group',
    label: 'Rounds',
    items: [{ id: 'tournament', label: 'Tournament', icon: Trophy }],
  },
];

const FLAT: SettingsNavItem[] = SETTINGS_NAV.flatMap(entry => (entry.kind === 'group' ? entry.items : [entry]));

/** The nav item behind a `?section` value, falling back to the first one when it is unknown. */
export function settingsSection(id: string): SettingsNavItem {
  return FLAT.find(section => section.id === id) ?? FLAT[0];
}

/** The item-config section behind a settings id (`items-rarity` -> `rarity`), or null when it is not one. */
export function itemSectionOf(id: SettingsSection): ItemConfigSection | null {
  const prefix = 'items-';
  return id.startsWith(prefix) ? (id.slice(prefix.length) as ItemConfigSection) : null;
}
