import { Flame, Layers, Settings2, Sparkles } from '@lucide/svelte';
import type { Component } from 'svelte';

/** The sections of the item configuration, in sidebar order. Each carries its heading, so the real panel
 *  and the skeleton shown while it loads stay in step. */
export type ItemConfigSection = 'general' | 'rarity' | 'affinity' | 'effect';

export const ITEM_CONFIG_SECTIONS: { id: ItemConfigSection; label: string; icon: Component<any> }[] = [
  { id: 'general', label: 'General', icon: Settings2 },
  { id: 'rarity', label: 'Rarity', icon: Layers },
  { id: 'affinity', label: 'Elements', icon: Flame },
  { id: 'effect', label: 'Effects', icon: Sparkles },
];

/** The heading of a section, for the panel (or skeleton) that shows it. */
export function itemConfigSection(id: ItemConfigSection) {
  return ITEM_CONFIG_SECTIONS.find(section => section.id === id) ?? ITEM_CONFIG_SECTIONS[0];
}
