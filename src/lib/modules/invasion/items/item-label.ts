import { titleCase } from '$lib/utils/string';

const LEVEL_DIGITS: Record<number, string> = { 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵' };

/** The `ᴸⱽ²` suffix an upgraded technique carries, the same one the bot prints in its battle lines and
 *  item cards. A level 1 copy is not "upgraded" and takes no tag. */
export function levelTag(level: number | null | undefined): string {
  if (level == null || level <= 1) return '';
  return `ᴸⱽ${LEVEL_DIGITS[level] ?? level}`;
}

/** An item's dashboard label: its stored name in title case, followed by the level tag when it was
 *  upgraded, so the list reads like the bot's own item names (`Blockᴸⱽ²`). */
export function itemLabel(name: string | null | undefined, level: number | null | undefined): string {
  return `${titleCase(name ?? '')}${levelTag(level)}`;
}
