<script lang="ts">
  import Card from '$lib/components/Card.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionConfig, InvasionItemMeta } from '$lib/api/endpoints';
  import ItemConfig from '$lib/modules/invasion/items/ItemConfig.svelte';
  import GeneralPanel from '$lib/modules/invasion/settings/GeneralPanel.svelte';
  import OwnershipPanel from '$lib/modules/invasion/settings/OwnershipPanel.svelte';
  import PlayersPanel from '$lib/modules/invasion/settings/PlayersPanel.svelte';
  import RanksPanel from '$lib/modules/invasion/settings/RanksPanel.svelte';
  import CombatPanel from '$lib/modules/invasion/settings/CombatPanel.svelte';
  import TournamentPanel from '$lib/modules/invasion/settings/TournamentPanel.svelte';
  import {
    SETTINGS_NAV,
    itemSectionOf,
    settingsSection,
    type SettingsNavItem,
    type SettingsSection,
  } from '$lib/modules/invasion/settings/settings-nav';
  import { pageTone } from '$lib/nav';
  import { toast } from '$lib/stores/toast.svelte';
  import { caps, toneText } from '$lib/ui';
  import { urlParam } from '$lib/utils/url-param';
  import { onMount } from 'svelte';

  // The settings the guild gives its invasion, grouped in a left column: the server setup, the item
  // catalog (its matching, rarities, elements and effects), and how a member's level is read. Each panel
  // owns its own Save; the open one is `?section=...`, so a reload, Back and a link keep the same view.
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

  const tone = pageTone();
  const sectionParam = urlParam('section', 'general');
  const active = $derived<SettingsSection>(settingsSection(sectionParam.value).id);
  const itemSection = $derived(itemSectionOf(active));

  let meta: InvasionItemMeta | null = $state(null);

  onMount(async () => {
    try {
      meta = await api.invasion.itemMeta(guildId);
    } catch (e: any) {
      toast('error', e.reason?.message ?? e.message ?? 'Could not load the item settings');
    }
  });
</script>

{#snippet navButton(item: SettingsNavItem)}
  <button
    type="button"
    class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors {active === item.id
      ? 'bg-zinc-800 text-zinc-100'
      : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}"
    onclick={() => (sectionParam.value = item.id)}
  >
    <item.icon class="h-4 w-4 shrink-0 {active === item.id ? toneText[tone()] : ''}" />
    {item.label}
  </button>
{/snippet}

<div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]">
  <Card>
    <nav class="space-y-3" aria-label="Settings">
      {#each SETTINGS_NAV as entry (entry.kind === 'group' ? entry.label : entry.id)}
        {#if entry.kind === 'group'}
          <div>
            <p class="{caps} px-3 text-zinc-500">{entry.label}</p>
            <div class="mt-1 space-y-1.5">
              {#each entry.items as item (item.id)}
                {@render navButton(item)}
              {/each}
            </div>
          </div>
        {:else}
          {@render navButton(entry)}
        {/if}
      {/each}
    </nav>
  </Card>

  <div class="min-w-0">
    {#if active === 'general'}
      <GeneralPanel {guildId} {config} {isAdmin} {onSaved} />
    {:else if active === 'players'}
      <PlayersPanel {guildId} {config} {isAdmin} {onSaved} />
    {:else if active === 'ranks'}
      <RanksPanel {guildId} {isAdmin} />
    {:else if active === 'combat'}
      <CombatPanel {guildId} {config} {isAdmin} {onSaved} />
    {:else if active === 'ownership'}
      <OwnershipPanel {guildId} {config} {isAdmin} {onSaved} />
    {:else if active === 'tournament'}
      <TournamentPanel {guildId} {config} {isAdmin} {onSaved} />
    {:else if itemSection}
      <ItemConfig {guildId} {isAdmin} {meta} section={itemSection} onChanged={next => (meta = next)} />
    {/if}
  </div>
</div>
