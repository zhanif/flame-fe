<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Card from '$lib/components/Card.svelte';
  import PremiumBadge from '$lib/components/PremiumBadge.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import { api, type DevLiveStats, type DevOverview } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import { router } from '$lib/stores/router.svelte';
  import { caps, toneText, type Tone } from '$lib/ui';
  import { formatDuration } from '$lib/utils/duration';
  import { Activity, ArrowUpRight, Blocks, Clock, Cpu, Crown, Server, ShieldCheck, Sparkles, Users, Wifi } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { onMount } from 'svelte';

  let overview: DevOverview | null = $state(null);
  let failed = $state(false);
  // Ping, memory and the server counts arrive over server-sent events; uptime is counted here, from the
  // overview's base and a local clock that ticks once a second.
  let live: DevLiveStats | null = $state(null);
  let overviewAt = $state(0);
  let now = $state(Date.now());

  onMount(() => {
    const source = new EventSource('/api/dev/live');
    source.onmessage = event => {
      try {
        live = JSON.parse(event.data) as DevLiveStats;
      } catch {
        /* a malformed line is skipped; the next event replaces it */
      }
    };
    const ticker = setInterval(() => (now = Date.now()), 1000);

    api.dev
      .overview()
      .then(next => {
        overview = next;
        overviewAt = Date.now();
      })
      .catch((e: any) => {
        failed = true;
        toast('error', e.message);
      });

    return () => {
      source.close();
      clearInterval(ticker);
    };
  });

  const data = $derived.by((): DevOverview | null => overview);
  // The same typed copy for the stream, which is only ever set from the event handler.
  const liveData = $derived.by((): DevLiveStats | null => live);
  const botPing = $derived(liveData?.ping ?? data?.bot.ping ?? 0);
  const botUptime = $derived(data ? data.bot.uptime_seconds + Math.max(0, Math.floor((now - overviewAt) / 1000)) : 0);
  const botMemory = $derived(liveData?.memory_bytes ?? data?.bot.memory_bytes ?? 0);
  const guildCount = $derived(liveData?.guilds ?? data?.bot.guilds ?? 0);
  const memberCount = $derived(liveData?.members ?? data?.bot.members ?? 0);

  const stats = $derived.by((): { label: string; value: string; icon: Component<any>; tone: Tone; hint: string }[] => {
    if (!data) return [];
    return [
      {
        label: 'Servers',
        value: guildCount.toLocaleString(),
        icon: Server,
        tone: 'sky',
        hint: `${data.bot.guild_rows.toLocaleString()} in the database`,
      },
      { label: 'Members', value: memberCount.toLocaleString(), icon: Users, tone: 'emerald', hint: 'Across every server' },
      { label: 'Premium', value: data.bot.premium_guilds.toLocaleString(), icon: Crown, tone: 'amber', hint: 'Permanent or time-boxed' },
      { label: 'Modules', value: data.bot.installed_modules.toLocaleString(), icon: Blocks, tone: 'violet', hint: 'Installs in total' },
      { label: 'Actions', value: data.activity.actions_24h.toLocaleString(), icon: Activity, tone: 'orange', hint: 'In the last 24 hours' },
      {
        label: 'Dev sessions',
        value: data.dev.active_sessions.toLocaleString(),
        icon: ShieldCheck,
        tone: 'rose',
        hint: `${data.dev.users} account${data.dev.users === 1 ? '' : 's'}`,
      },
    ];
  });

  const topModules = $derived(data?.activity.top_modules ?? []);
  const topMax = $derived(Math.max(1, ...topModules.map(module => module.count)));
  const recent = $derived(data?.activity.recent_guilds ?? []);

  function bytes(value: number): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = value;
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
      size /= 1024;
      unit += 1;
    }
    return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
  }

  const joined = (ts: string) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
</script>

{#if failed}
  <Card class="text-center py-10">
    <p class="text-sm font-semibold text-zinc-200">The overview could not be loaded</p>
    <p class="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
      The bot may still be starting, or the database is unreachable. Reload the page in a moment.
    </p>
  </Card>
{:else if !data}
  <div class="space-y-5" aria-hidden="true">
    <div class="h-36 rounded-2xl border border-zinc-700/60 bg-zinc-900 animate-pulse"></div>
    <div class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {#each Array(6) as _}
        <div class="h-24 rounded-2xl border border-zinc-700/60 bg-zinc-900 animate-pulse"></div>
      {/each}
    </div>
    <div class="grid gap-5 lg:grid-cols-2">
      <div class="h-64 rounded-2xl border border-zinc-700/60 bg-zinc-900 animate-pulse"></div>
      <div class="h-64 rounded-2xl border border-zinc-700/60 bg-zinc-900 animate-pulse"></div>
    </div>
  </div>
{:else}
  <div class="space-y-5">
    <div class="relative overflow-hidden rounded-2xl border border-zinc-700/60 bg-zinc-900 p-5 shadow-sm shadow-black/10">
      <div class="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-orange-500/10 blur-3xl" aria-hidden="true"></div>
      <div class="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex items-center gap-4 min-w-0">
          {#if data.bot.avatar_url}
            <img src={data.bot.avatar_url} alt="" class="w-14 h-14 rounded-2xl ring-2 ring-orange-500/30" />
          {:else}
            <div class="w-14 h-14 rounded-2xl bg-orange-500/15 ring-1 ring-orange-500/30" aria-hidden="true"></div>
          {/if}
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="font-display text-xl font-extrabold tracking-tight text-zinc-100 truncate">{data.bot.name ?? 'The bot'}</h2>
              <Badge tone="success">Online</Badge>
              {#if live}
                <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400" title="Updated live">
                  <span class="relative flex h-1.5 w-1.5">
                    <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60"></span>
                    <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                  </span>
                  Live
                </span>
              {/if}
            </div>
            <p class="mt-1 text-xs text-zinc-500">Running for {formatDuration(botUptime)} across {guildCount} servers</p>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-4 lg:gap-6 lg:shrink-0 lg:border-l lg:border-zinc-700/50 lg:pl-6">
          <div>
            <p class="flex items-center gap-1.5 {caps} text-zinc-500"><Wifi class="w-3.5 h-3.5 text-sky-400" />Ping</p>
            <p class="mt-0.5 font-display text-lg font-extrabold text-zinc-100">
              {botPing}<span class="ml-0.5 text-xs font-semibold text-zinc-500">ms</span>
            </p>
          </div>
          <div>
            <p class="flex items-center gap-1.5 {caps} text-zinc-500"><Clock class="w-3.5 h-3.5 text-emerald-400" />Uptime</p>
            <p class="mt-0.5 font-display text-lg font-extrabold text-zinc-100 whitespace-nowrap">{formatDuration(botUptime)}</p>
          </div>
          <div>
            <p class="flex items-center gap-1.5 {caps} text-zinc-500"><Cpu class="w-3.5 h-3.5 text-violet-400" />Memory</p>
            <p class="mt-0.5 font-display text-lg font-extrabold text-zinc-100 whitespace-nowrap">{bytes(botMemory)}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {#each stats as stat (stat.label)}
        <div
          class="rounded-2xl border border-zinc-700/60 bg-zinc-900 p-4 shadow-sm shadow-black/10 {stat.tone === 'amber'
            ? 'ring-1 ring-amber-400/20'
            : ''}"
        >
          <p class="flex items-center gap-1.5 {caps} text-zinc-500">
            <stat.icon class="w-3.5 h-3.5 {toneText[stat.tone]}" />{stat.label}
          </p>
          <p class="mt-1 font-display text-2xl font-extrabold text-zinc-100 leading-8 {stat.tone === 'amber' ? 'text-amber-200' : ''}">
            {stat.value}
          </p>
          <p class="text-[11px] text-zinc-600 truncate" title={stat.hint}>{stat.hint}</p>
        </div>
      {/each}
    </div>

    <div class="grid gap-5 lg:grid-cols-2">
      <Card>
        <div class="flex items-center justify-between gap-3 mb-4">
          <SectionTitle icon={Sparkles} tone="violet" title="Most installed modules" />
          <span class="text-[11px] text-zinc-600">across every server</span>
        </div>
        {#if topModules.length === 0}
          <p class="py-6 text-center text-xs text-zinc-500">No module has been installed yet.</p>
        {:else}
          <div class="space-y-3.5">
            {#each topModules as module (module.id)}
              <div>
                <div class="flex items-center justify-between gap-3 text-xs">
                  <span class="font-medium text-zinc-300 truncate">{module.name}</span>
                  <span class="shrink-0 text-zinc-500">{module.count}</span>
                </div>
                <div class="mt-1.5 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    class="h-full rounded-full bg-gradient-to-r from-violet-500/70 to-violet-400"
                    style="width: {Math.max(6, Math.round((module.count / topMax) * 100))}%"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </Card>

      <Card flush>
        <div class="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <SectionTitle icon={Server} tone="sky" title="Recently added servers" />
          <button
            type="button"
            onclick={() => router.devPage('guilds')}
            class="flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer transition-colors"
          >
            All servers <ArrowUpRight class="w-3 h-3" />
          </button>
        </div>
        {#if recent.length === 0}
          <p class="px-5 pb-6 text-center text-xs text-zinc-500">The bot has not joined a server yet.</p>
        {:else}
          <ul class="divide-y divide-zinc-800/40 border-t border-zinc-800/40">
            {#each recent as guild (guild.id)}
              <li class="flex items-center gap-3 px-5 py-2.5">
                <Avatar src={guild.icon_url} name={guild.name} id={guild.id} size="sm" />
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold text-zinc-200 truncate">{guild.name}</p>
                  <p class="text-[11px] text-zinc-500">Joined {joined(guild.joined_at)}</p>
                </div>
                {#if guild.premium}<PremiumBadge until={guild.premium_until} />{/if}
                {#if !guild.bot_present}<Badge tone="danger">Gone</Badge>{:else}<Badge tone="neutral">{guild.member_count ?? '—'}</Badge
                  >{/if}
              </li>
            {/each}
          </ul>
        {/if}
      </Card>
    </div>
  </div>
{/if}
