<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Card from '$lib/components/Card.svelte';
  import ModulesSection from '$lib/components/ModulesSection.svelte';
  import PageHeader from '$lib/components/PageHeader.svelte';
  import PremiumBadge from '$lib/components/PremiumBadge.svelte';
  import { api } from '$lib/api/endpoints';
  import { moduleCatalog } from '$lib/stores/modules.svelte';
  import { session } from '$lib/stores/session.svelte';
  import { caps, type Tone, toneText } from '$lib/ui';
  import { Blocks, Hash, Package, Shield, Users } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { onMount } from 'svelte';

  let { guildId, isAdmin }: { guildId: string; isAdmin: boolean } = $props();

  let roleCount: number | null = $state(null);
  let channelCount: number | null = $state(null);
  let countsLoading = $state(true);

  const modules = $derived(moduleCatalog.entries);
  const loading = $derived(countsLoading || moduleCatalog.loading);
  const guild = $derived(session.guild(guildId));
  const installed = $derived(modules.filter(m => m.installed).length);

  const stats: () => { label: string; value: number | null; icon: Component<any>; tone: Tone }[] = () => [
    { label: 'Installed', value: installed, icon: Blocks, tone: 'emerald' },
    { label: 'Available', value: modules.length - installed, icon: Package, tone: 'sky' },
    { label: 'Roles', value: roleCount, icon: Shield, tone: 'violet' },
    { label: 'Channels', value: channelCount, icon: Hash, tone: 'amber' },
  ];

  onMount(async () => {
    const [roles, channels] = await Promise.allSettled([api.roles(guildId), api.channels(guildId)]);
    if (roles.status === 'fulfilled') roleCount = roles.value.length;
    if (channels.status === 'fulfilled') channelCount = channels.value.length;
    countsLoading = false;
  });
</script>

<PageHeader page="dashboard" description="Your server at a glance" />

<div class="space-y-5">
  <Card class="relative flex flex-col lg:flex-row lg:items-center gap-5 {guild?.premium ? 'ring-1 ring-amber-400/20' : ''}">
    {#if guild?.premium}
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/70 to-transparent"
        aria-hidden="true"
      ></div>
    {/if}
    <div class="flex items-center gap-3.5 min-w-0 lg:flex-1">
      {#if guild}
        <Avatar src={guild.icon_url} name={guild.name} id={guild.id} />
        <div class="min-w-0">
          <h2 class="font-display text-base font-extrabold text-zinc-100 truncate leading-6">{guild.name}</h2>
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-0.5">
            <span class="flex items-center gap-1.5 text-xs text-zinc-400">
              <Users class="w-3.5 h-3.5 text-zinc-500" />
              {guild.member_count ? `${guild.member_count.toLocaleString()} members` : 'Members unavailable'}
            </span>
            <Badge tone="success">Online</Badge>
            <Badge tone={guild.access === 'admin' ? 'brand' : 'info'}>{guild.access === 'admin' ? 'Admin' : 'Moderator'}</Badge>
            {#if guild.premium}<PremiumBadge until={guild.premium_until} />{/if}
          </div>
        </div>
      {:else}
        <div class="h-11 w-11 shrink-0 rounded-xl bg-zinc-700/40 animate-pulse" aria-hidden="true"></div>
        <div class="min-w-0 flex-1 space-y-2" aria-hidden="true">
          <div class="h-4 w-40 max-w-full rounded bg-zinc-700/40 animate-pulse"></div>
          <div class="h-3 w-56 max-w-full rounded bg-zinc-700/30 animate-pulse"></div>
        </div>
      {/if}
    </div>

    <div
      class="grid grid-cols-2 sm:grid-cols-4 gap-y-4 pt-5 lg:pt-0 border-t lg:border-t-0 border-zinc-700/50 lg:flex lg:divide-x divide-zinc-700/50"
    >
      {#each stats() as stat (stat.label)}
        <div class="lg:px-6 lg:first:pl-0 lg:last:pr-0">
          <p class="flex items-center gap-1.5 {caps} text-zinc-500">
            <stat.icon class="w-3.5 h-3.5 {toneText[stat.tone]}" />{stat.label}
          </p>
          {#if loading}
            <div class="h-6 w-8 rounded bg-zinc-700/40 animate-pulse mt-1.5" aria-hidden="true"></div>
          {:else}
            <p class="font-display text-xl font-extrabold text-zinc-100 leading-7 mt-0.5">{stat.value ?? '-'}</p>
          {/if}
        </div>
      {/each}
    </div>
  </Card>

  <ModulesSection {guildId} {isAdmin} {modules} {loading} onchange={() => moduleCatalog.reload()} />
</div>
