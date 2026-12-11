<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Card from '$lib/components/Card.svelte';
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import PremiumBadge from '$lib/components/PremiumBadge.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import type { UserGuild } from '$lib/api/endpoints';
  import { bot } from '$lib/stores/bot.svelte';
  import { session } from '$lib/stores/session.svelte';
  import { ChevronRight, Lock, Plus, Server } from '@lucide/svelte';
  import { onMount } from 'svelte';

  onMount(() => {
    session.loadGuilds();
  });

  const guilds = $derived([...session.guilds].sort((a, b) => Number(b.bot_present) - Number(a.bot_present)));
  const addedCount = $derived(guilds.filter(g => g.bot_present).length);
  const loading = $derived(session.guildsLoading && guilds.length === 0);
</script>

{#snippet serverPanel(guild: UserGuild)}
  {@const added = guild.bot_present}
  {@const canAdd = guild.access === 'admin' && !!bot.inviteUrl}
  {@const href = added ? `#/guild/${guild.id}/dashboard` : canAdd ? `${bot.inviteUrl}&guild_id=${guild.id}` : null}
  {@const muted = added ? '' : href ? 'opacity-60 hover:opacity-100' : 'opacity-50'}
  {@const meta = [
    guild.member_count ? `${guild.member_count.toLocaleString()} members` : null,
    guild.access === 'admin' ? 'Admin' : 'Moderator',
  ]
    .filter(Boolean)
    .join(' \u00b7 ')}

  <Card
    {href}
    interactive={!!href}
    accent={guild.premium ? 'amber' : null}
    target={href && !added ? '_blank' : undefined}
    rel={href && !added ? 'noopener' : undefined}
    class="group flex items-center gap-3.5 {muted}"
  >
    <div class="relative shrink-0">
      <Avatar src={guild.icon_url} name={guild.name} id={guild.id} dim={!added} />
      {#if added}
        <span
          class="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-zinc-900 bg-emerald-400"
          title="{bot.name} is in this server"
        ></span>
      {/if}
    </div>

    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2 min-w-0">
        {#if guild.premium}<PremiumBadge compact until={guild.premium_until} />{/if}
        <p class="text-sm font-semibold text-zinc-100 truncate">{guild.name}</p>
      </div>
      <p class="text-xs text-zinc-500 mt-1 truncate">{meta}</p>
    </div>

    {#if href}
      <span
        class="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-zinc-700/70 text-zinc-500 transition duration-200 {guild.premium
          ? 'group-hover:border-amber-400/50 group-hover:bg-amber-400/10 group-hover:text-amber-300'
          : 'group-hover:border-orange-500/40 group-hover:bg-orange-500/10 group-hover:text-orange-400'}"
      >
        {#if added}<ChevronRight class="w-4 h-4" />{:else}<Plus class="w-4 h-4" />{/if}
      </span>
    {:else}
      <span
        class="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-zinc-800 text-zinc-600"
        title="Only an admin of this server can add {bot.name}"
      >
        <Lock class="w-3.5 h-3.5" />
      </span>
    {/if}
  </Card>
{/snippet}

<div class="max-w-5xl mx-auto p-5 min-h-screen flex flex-col">
  <div class="flex items-center justify-between gap-3">
    <div class="flex items-center gap-3 min-w-0">
      {#if bot.avatar}
        <img src={bot.avatar} alt="" class="w-10 h-10 rounded-full ring-2 ring-orange-500/40" />
      {/if}
      <span class="font-display text-lg font-extrabold tracking-tight text-zinc-100">{bot.name}</span>
    </div>
    <ThemeToggle />
  </div>

  <div class="mt-10 mb-6">
    <h1 class="font-display text-3xl font-extrabold tracking-tight text-zinc-100">
      Your <span class="text-orange-400">servers</span>
    </h1>
    {#if loading}
      <div class="h-5 mt-2 flex items-center" aria-hidden="true"><div class="h-3 w-56 rounded bg-zinc-700/40 animate-pulse"></div></div>
    {:else}
      <p class="text-sm text-zinc-500 mt-2 h-5">{addedCount} of {session.guilds.length} servers have {bot.name} added</p>
    {/if}
  </div>

  {#if loading}
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {#each Array(6) as _}
        <Card class="flex items-center gap-3.5">
          <div class="w-11 h-11 rounded-xl bg-zinc-700/40 animate-pulse shrink-0"></div>
          <div class="flex-1 space-y-2">
            <div class="h-3 w-2/3 rounded bg-zinc-700/40 animate-pulse"></div>
            <div class="h-2.5 w-1/3 rounded bg-zinc-700/30 animate-pulse"></div>
          </div>
          <div class="w-7 h-7 rounded-full bg-zinc-700/30 animate-pulse shrink-0"></div>
        </Card>
      {/each}
    </div>
  {:else if session.guilds.length === 0}
    <Card class="text-center py-10">
      <Server class="w-8 h-8 text-zinc-500 mx-auto mb-3" />
      <p class="text-sm font-semibold text-zinc-200">No servers yet</p>
      <p class="text-xs text-zinc-500 mt-1">Servers you can manage will appear here.</p>
    </Card>
  {:else}
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {#each guilds as guild (guild.id)}{@render serverPanel(guild)}{/each}
    </div>
  {/if}

  <footer class="mt-auto pt-12 pb-1">
    <div class="pt-5 border-t border-zinc-800/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
      <p>&copy; {new Date().getFullYear()} {bot.name}. Not affiliated with Discord.</p>
      <LegalLinks />
    </div>
  </footer>
</div>
