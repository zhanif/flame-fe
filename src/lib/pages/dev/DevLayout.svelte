<script lang="ts">
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import Tile from '$lib/components/Tile.svelte';
  import { devSession } from '$lib/stores/dev-session.svelte';
  import { router, type DevPage } from '$lib/stores/router.svelte';
  import { toneText, type Tone } from '$lib/ui';
  import { ArrowLeft, Flame, LayoutDashboard, LogOut, ScrollText, Server } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { fly } from 'svelte/transition';
  import DevAuditPage from './DevAuditPage.svelte';
  import DevDashboardPage from './DevDashboardPage.svelte';
  import DevGuildsPage from './DevGuildsPage.svelte';

  interface DevNav {
    id: DevPage;
    label: string;
    description: string;
    icon: Component<any>;
    tone: Tone;
  }

  const NAV: DevNav[] = [
    { id: 'dashboard', label: 'Overview', description: 'The bot and its servers at a glance', icon: LayoutDashboard, tone: 'orange' },
    { id: 'guilds', label: 'Servers', description: 'Every guild, its plan and its people', icon: Server, tone: 'sky' },
    { id: 'audit', label: 'Audit', description: 'Dev sign-ins, sessions and attempts', icon: ScrollText, tone: 'violet' },
  ];

  const current = $derived(router.dev === 'login' || !router.dev ? 'dashboard' : router.dev);
  const page = $derived(NAV.find(item => item.id === current) ?? NAV[0]);
  const user = $derived(devSession.user);
  const displayName = $derived(user?.display_name || user?.username || 'Dev');

  let signingOut = $state(false);

  async function logout() {
    if (signingOut) return;
    signingOut = true;
    try {
      await devSession.logout();
      router.devPage('login');
    } finally {
      signingOut = false;
    }
  }
</script>

<div class="min-h-screen flex bg-zinc-950">
  <aside class="w-64 shrink-0 sticky top-0 h-screen bg-zinc-900 border-r border-zinc-800/60 flex flex-col overflow-hidden">
    <div class="px-5 h-[69px] shrink-0 border-b border-zinc-800/50 flex items-center gap-3">
      <Tile icon={Flame} tone="orange" />
      <div class="min-w-0">
        <p class="font-display text-base font-extrabold tracking-tight text-zinc-100 leading-5">Dev Portal</p>
        <p class="text-[11px] text-zinc-500 truncate">Restricted panel</p>
      </div>
    </div>

    <div class="px-3 pt-4 pb-2 shrink-0">
      <button
        onclick={() => router.home()}
        class="group w-full h-10 flex items-center gap-3 px-3 rounded-xl bg-zinc-800/40 hover:bg-zinc-800/70 text-left cursor-pointer ring-1 ring-zinc-700/40 hover:ring-orange-500/30 transition"
      >
        <ArrowLeft class="w-4 h-4 text-zinc-500 group-hover:text-orange-400 transition-colors" />
        <span class="text-sm font-semibold text-zinc-200 truncate">Back to dashboard</span>
      </button>
    </div>

    <nav class="px-3 pt-3 space-y-1" aria-label="Dev portal">
      {#each NAV as item (item.id)}
        {@const active = current === item.id}
        <button
          onclick={() => router.devPage(item.id)}
          class="group w-full h-10 flex items-center gap-3 px-3 rounded-xl text-left text-sm font-medium transition cursor-pointer {active
            ? 'bg-zinc-800 text-zinc-100 ring-1 ring-zinc-700'
            : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'}"
        >
          <item.icon class="w-[18px] h-[18px] shrink-0 {toneText[item.tone]}" />
          {item.label}
        </button>
      {/each}
    </nav>

    <div class="mt-auto p-3">
      <div class="rounded-xl bg-zinc-800/40 ring-1 ring-zinc-700/40 p-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <div
            class="flex items-center justify-center w-8 h-8 shrink-0 rounded-full bg-emerald-500/15 text-emerald-300 font-display text-xs font-bold ring-1 ring-emerald-500/25"
          >
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-semibold text-zinc-100 truncate">{displayName}</p>
            <p class="text-[11px] text-zinc-500 truncate">@{user?.username}</p>
          </div>
        </div>
        <button
          type="button"
          onclick={logout}
          disabled={signingOut}
          class="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900/60 px-2 py-1.5 text-xs font-medium text-zinc-400 ring-1 ring-zinc-700/60 hover:text-zinc-100 hover:ring-zinc-600 transition cursor-pointer disabled:opacity-50"
        >
          <LogOut class="w-3.5 h-3.5" />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </div>
  </aside>

  <main class="flex-1 min-w-0">
    <div
      class="sticky top-0 z-30 flex items-center justify-between gap-3 px-5 h-[69px] border-b border-zinc-800/50 bg-zinc-950/70 backdrop-blur-md"
    >
      <div class="flex items-center gap-3 min-w-0">
        <div class="flex items-center justify-center w-9 h-9 rounded-xl bg-zinc-800/60 ring-1 ring-zinc-700/50">
          <page.icon class="w-4 h-4 {toneText[page.tone]}" />
        </div>
        <div class="min-w-0">
          <h1 class="font-display text-base font-bold text-zinc-100 leading-5">{page.label}</h1>
          <p class="text-xs text-zinc-500 truncate">{page.description}</p>
        </div>
      </div>
      <ThemeToggle />
    </div>

    <div class="p-5">
      {#key current}
        <div in:fly={{ y: 8, duration: 220 }}>
          {#if current === 'guilds'}
            <DevGuildsPage />
          {:else if current === 'audit'}
            <DevAuditPage />
          {:else}
            <DevDashboardPage />
          {/if}
        </div>
      {/key}
    </div>
  </main>
</div>
