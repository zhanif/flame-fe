<script lang="ts">
  import Avatar from '$lib/components/Avatar.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Card from '$lib/components/Card.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import LeaderboardSkeleton from '$lib/modules/invasion/leaderboard/LeaderboardSkeleton.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionLeaderboard, InvasionLeaderboardPlayer, InvasionLeaderboardRange } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import { caps, td, th, tile, toneText, type Tone } from '$lib/ui';
  import {
    Coins,
    Crown,
    Flame,
    Layers,
    Package,
    ScrollText,
    Sparkles,
    Swords,
    Target,
    TrendingDown,
    TrendingUp,
    Trophy,
    Users,
    Zap,
  } from '@lucide/svelte';
  import { onMount } from 'svelte';
  import { titleCase } from '$lib/utils/string';

  // The guild's invasion at a glance: the counts, the running rankings, the daily volume, the guild's
  // make-up, the coin flow, the item facts, the newest rounds and a few highlights. One window drives
  // every panel, so the page always describes the same stretch of time.
  let { guildId }: { guildId: string } = $props();

  const RANGES = [
    { id: '7d', label: '7 days' },
    { id: '30d', label: '30 days' },
    { id: 'all', label: 'All time' },
  ];

  const METRICS: { id: string; label: string; icon: any; tone: Tone }[] = [
    { id: 'coins', label: 'Coins', icon: Coins, tone: 'amber' },
    { id: 'level', label: 'Level', icon: Zap, tone: 'violet' },
    { id: 'wins', label: 'Wins', icon: Trophy, tone: 'emerald' },
    { id: 'damage', label: 'Damage', icon: Swords, tone: 'red' },
    { id: 'performance', label: 'Performance', icon: Sparkles, tone: 'sky' },
  ];

  const TYPE_LABELS: Record<string, string> = {
    raid: 'Raid',
    challenge: 'Challenge',
    versus: 'Versus',
    mission: 'Mission',
    training: 'Training',
    tournament_round_of_16: 'Tournament · R16',
    tournament_quarterfinals: 'Tournament · QF',
    tournament_semifinals: 'Tournament · SF',
    tournament_final: 'Tournament · Final',
  };

  const KIND_LABELS: Record<string, string> = {
    mission: 'Missions',
    challenge: 'Challenges',
    training: 'Training',
    raid: 'Raids',
    unknown: 'Untagged',
  };

  const number = new Intl.NumberFormat('en');
  const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

  let range = $state('30d');
  let metric = $state('coins');
  let data = $state<InvasionLeaderboard | null>(null);
  let loading = $state(true);
  let request = 0;

  async function load() {
    const current = ++request;
    loading = true;
    try {
      const next = await api.invasion.leaderboard(guildId, range as InvasionLeaderboardRange);
      if (current === request) data = next;
    } catch (e: any) {
      if (current === request) toast('error', e?.message ?? 'Could not load the invasion leaderboard');
    } finally {
      if (current === request) loading = false;
    }
  }

  onMount(load);

  const metricMeta = $derived(METRICS.find(item => item.id === metric) ?? METRICS[0]);
  const ranking = $derived((data?.top[metric as keyof InvasionLeaderboard['top']] ?? []) as InvasionLeaderboardPlayer[]);
  const empty = $derived(Boolean(data && data.totals.players === 0 && data.totals.rounds === 0));
  const maxDaily = $derived(Math.max(1, ...(data?.activity ?? []).map(day => Math.max(day.started, day.finished))));
  const maxRarity = $derived(Math.max(1, ...Object.values(data?.items.by_rarity ?? {})));
  const kindRows = $derived(
    Object.entries(data?.composition.system_by_kind ?? {})
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count),
  );
  const kindTotal = $derived(kindRows.reduce((sum, row) => sum + row.count, 0) || 1);
  const typeRows = $derived(Object.entries(data?.economy.by_type ?? {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])));

  const value = (player: InvasionLeaderboardPlayer): string => {
    switch (metric) {
      case 'level':
        return number.format(player.level);
      case 'wins':
        return number.format(player.wins);
      case 'damage':
        return compact.format(player.damage);
      case 'performance':
        return player.performance.toFixed(1);
      default:
        return number.format(player.coins);
    }
  };

  const rankTone = (index: number) =>
    index === 0 ? 'text-amber-300' : index === 1 ? 'text-zinc-300' : index === 2 ? 'text-orange-400' : 'text-zinc-600';

  const dayLabel = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });

  const statusTone = (status: string): 'info' | 'success' => (status === 'started' ? 'info' : 'success');

  const kpi = $derived(
    data
      ? [
          {
            label: 'Rounds',
            value: number.format(data.totals.rounds),
            hint: `${number.format(data.totals.active_rounds)} running now`,
            icon: ScrollText,
            tone: 'amber' as Tone,
          },
          {
            label: 'Players',
            value: number.format(data.totals.players),
            hint: `${number.format(data.totals.member_players)} members · ${number.format(data.totals.system_players)} bosses`,
            icon: Users,
            tone: 'blue' as Tone,
          },
          {
            label: 'Coins held',
            value: compact.format(data.totals.coins),
            hint: 'Current circulation',
            icon: Coins,
            tone: 'emerald' as Tone,
          },
          {
            label: 'Fights',
            value: number.format(data.totals.fights),
            hint: `${number.format(data.totals.actions)} actions logged`,
            icon: Swords,
            tone: 'red' as Tone,
          },
          {
            label: 'Ledger',
            value: number.format(data.totals.transactions),
            hint: `${compact.format(data.economy.earned)} in · ${compact.format(data.economy.spent)} out`,
            icon: Layers,
            tone: 'violet' as Tone,
          },
        ]
      : [],
  );
</script>

{#if !data && loading}
  <LeaderboardSkeleton />
{:else if empty}
  <EmptyState
    kind="modules"
    title="No invasion data yet"
    description="Once players register and rounds are fought, the rankings and every panel here fill in."
  />
{:else if data}
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="font-display text-sm font-bold text-zinc-100">Guild leaderboard</h2>
        <p class="mt-0.5 text-xs text-zinc-500">Every panel below counts over the same window.</p>
      </div>
      <SegmentedControl bind:value={range} options={RANGES} label="Window" onchange={load} />
    </div>

    <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5 {loading ? 'opacity-70 transition-opacity' : ''}">
      {#each kpi as stat (stat.label)}
        <Card class="relative overflow-hidden">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="{caps} text-zinc-500">{stat.label}</p>
              <p class="mt-1 font-display text-2xl font-extrabold text-zinc-100 leading-8">{stat.value}</p>
              <p class="mt-0.5 truncate text-[11px] text-zinc-500">{stat.hint}</p>
            </div>
            <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl {tile[stat.tone]}">
              <stat.icon class="h-5 w-5" />
            </div>
          </div>
        </Card>
      {/each}
    </div>

    <Card flush>
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/60 p-5">
        <div class="flex items-center gap-2">
          <metricMeta.icon class="h-4 w-4 {toneText[metricMeta.tone]}" />
          <h3 class="font-display text-sm font-bold text-zinc-100">Top players by {metricMeta.label.toLowerCase()}</h3>
        </div>
        <SegmentedControl bind:value={metric} options={METRICS} label="Ranking" />
      </div>
      {#if ranking.length}
        <div class="overflow-x-auto">
          <table class="w-full min-w-[640px]">
            <thead>
              <tr class="border-b border-zinc-800/60">
                <th class="{th} w-16">#</th>
                <th class={th}>Player</th>
                <th class="{th} w-28">Level</th>
                <th class="{th} w-32 text-right">{metricMeta.label}</th>
                <th class="{th} w-28 text-right">Rounds</th>
                <th class="{th} w-28 text-right">Win rate</th>
              </tr>
            </thead>
            <tbody>
              {#each ranking as player, index (player.id)}
                <tr class="border-b border-zinc-800/40 transition-colors last:border-0 hover:bg-zinc-800/20">
                  <td class={td}>
                    <span class="flex items-center gap-1.5 font-display font-bold {rankTone(index)}">
                      {#if index === 0}<Crown class="h-3.5 w-3.5" />{/if}
                      {index + 1}
                    </span>
                  </td>
                  <td class={td}>
                    <div class="flex items-center gap-2.5">
                      <Avatar src={player.avatar_url} name={player.name} id={player.user_id} size="sm" />
                      <span class="truncate text-sm font-medium text-zinc-200">{player.name}</span>
                      {#if player.type === 'system'}
                        <Badge tone="neutral">Boss</Badge>
                      {/if}
                    </div>
                  </td>
                  <td class="{td} text-zinc-400">{number.format(player.level)}</td>
                  <td class="{td} text-right font-display font-bold text-zinc-100">{value(player)}</td>
                  <td class="{td} text-right text-zinc-400">{number.format(player.rounds)}</td>
                  <td class="{td} text-right text-zinc-400">{Math.round(player.win_rate * 100)}%</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="p-5 text-xs text-zinc-500">Nobody has fought in this window yet.</p>
      {/if}
    </Card>

    <div class="grid gap-5 lg:grid-cols-2">
      <Card>
        <div class="flex items-center gap-2">
          <Flame class="h-4 w-4 text-orange-400" />
          <h3 class="font-display text-sm font-bold text-zinc-100">Round activity</h3>
          <span class="ml-auto flex items-center gap-3 text-[11px] text-zinc-500">
            <span class="flex items-center gap-1"><span class="h-2 w-2 rounded-sm bg-orange-500/80"></span>Started</span>
            <span class="flex items-center gap-1"><span class="h-2 w-2 rounded-sm bg-emerald-500/80"></span>Finished</span>
          </span>
        </div>
        <div class="mt-4 flex h-36 items-end gap-1">
          {#each data.activity as day (day.day)}
            <div
              class="group relative flex h-full flex-1 items-end justify-center gap-0.5"
              title="{dayLabel(day.day)} · {day.started} started, {day.finished} finished"
            >
              <div
                class="w-1/2 rounded-t bg-orange-500/70 transition-all group-hover:bg-orange-400"
                style="height: {(day.started / maxDaily) * 100}%"
              ></div>
              <div
                class="w-1/2 rounded-t bg-emerald-500/70 transition-all group-hover:bg-emerald-400"
                style="height: {(day.finished / maxDaily) * 100}%"
              ></div>
            </div>
          {/each}
        </div>
        <div class="mt-2 flex justify-between text-[10px] text-zinc-600">
          <span>{dayLabel(data.activity[0]?.day ?? '')}</span>
          <span>{dayLabel(data.activity[data.activity.length - 1]?.day ?? '')}</span>
        </div>
      </Card>

      <Card>
        <div class="flex items-center gap-2">
          <Users class="h-4 w-4 text-blue-400" />
          <h3 class="font-display text-sm font-bold text-zinc-100">Who plays</h3>
        </div>
        <div class="mt-4 grid grid-cols-2 gap-3">
          {#each [{ label: 'Members', count: data.composition.players_by_type.user ?? 0, tone: 'blue' as Tone }, { label: 'Bosses', count: data.composition.players_by_type.system ?? 0, tone: 'violet' as Tone }] as group (group.label)}
            <div class="rounded-xl bg-zinc-800/30 p-3 ring-1 ring-zinc-700/40">
              <p class="{caps} text-zinc-500">{group.label}</p>
              <p class="mt-1 font-display text-xl font-extrabold text-zinc-100">{number.format(group.count)}</p>
            </div>
          {/each}
        </div>
        <p class="{caps} mt-4 text-zinc-500">Boss kinds</p>
        <div class="mt-2 space-y-2">
          {#each kindRows as row (row.kind)}
            <div class="flex items-center gap-2">
              <span class="w-24 shrink-0 truncate text-xs text-zinc-400">{KIND_LABELS[row.kind] ?? row.kind}</span>
              <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800/60">
                <div class="h-full rounded-full bg-violet-500/70" style="width: {(row.count / kindTotal) * 100}%"></div>
              </div>
              <span class="w-8 shrink-0 text-right text-xs font-medium text-zinc-300">{row.count}</span>
            </div>
          {:else}
            <p class="text-xs text-zinc-500">No system players yet.</p>
          {/each}
        </div>
      </Card>
    </div>

    <div class="grid gap-5 lg:grid-cols-2">
      <Card>
        <div class="flex items-center gap-2">
          <TrendingUp class="h-4 w-4 text-emerald-400" />
          <h3 class="font-display text-sm font-bold text-zinc-100">Coin flow</h3>
        </div>
        <div class="mt-4 grid grid-cols-3 gap-3">
          <div>
            <p class="{caps} text-zinc-500">Earned</p>
            <p class="mt-1 font-display text-lg font-extrabold text-emerald-300">+{compact.format(data.economy.earned)}</p>
          </div>
          <div>
            <p class="{caps} text-zinc-500">Spent</p>
            <p class="mt-1 font-display text-lg font-extrabold text-red-300">-{compact.format(data.economy.spent)}</p>
          </div>
          <div>
            <p class="{caps} text-zinc-500">Net</p>
            <p class="mt-1 font-display text-lg font-extrabold {data.economy.net >= 0 ? 'text-zinc-100' : 'text-red-300'}">
              {data.economy.net >= 0 ? '+' : ''}{compact.format(data.economy.net)}
            </p>
          </div>
        </div>
        {#if typeRows.length}
          <div class="mt-4 flex flex-wrap gap-1.5">
            {#each typeRows as [type, amount] (type)}
              <span class="rounded-md bg-zinc-800/50 px-2 py-1 text-[11px] text-zinc-400 ring-1 ring-zinc-700/40">
                {type}
                <span class={amount >= 0 ? 'text-emerald-300' : 'text-red-300'}>{amount >= 0 ? '+' : ''}{compact.format(amount)}</span>
              </span>
            {/each}
          </div>
        {/if}
        <div class="mt-4 grid grid-cols-2 gap-4">
          <div>
            <p class="{caps} flex items-center gap-1 text-zinc-500"><TrendingUp class="h-3 w-3" /> Top earners</p>
            <ul class="mt-2 space-y-1.5">
              {#each data.economy.top_earners as mover (mover.id)}
                <li class="flex items-center justify-between gap-2 text-xs">
                  <span class="truncate text-zinc-300">{mover.name}</span>
                  <span class="shrink-0 font-medium text-emerald-300">+{compact.format(mover.amount)}</span>
                </li>
              {:else}
                <li class="text-xs text-zinc-600">Nothing earned.</li>
              {/each}
            </ul>
          </div>
          <div>
            <p class="{caps} flex items-center gap-1 text-zinc-500"><TrendingDown class="h-3 w-3" /> Top spenders</p>
            <ul class="mt-2 space-y-1.5">
              {#each data.economy.top_spenders as mover (mover.id)}
                <li class="flex items-center justify-between gap-2 text-xs">
                  <span class="truncate text-zinc-300">{mover.name}</span>
                  <span class="shrink-0 font-medium text-red-300">-{compact.format(mover.amount)}</span>
                </li>
              {:else}
                <li class="text-xs text-zinc-600">Nothing spent.</li>
              {/each}
            </ul>
          </div>
        </div>
      </Card>

      <Card>
        <div class="flex items-center gap-2">
          <Package class="h-4 w-4 text-green-400" />
          <h3 class="font-display text-sm font-bold text-zinc-100">Items</h3>
        </div>
        <p class="{caps} mt-4 text-zinc-500">Catalog by rarity</p>
        <div class="mt-2 space-y-2">
          {#each Object.entries(data.items.by_rarity).sort((a, b) => b[1] - a[1]) as [rarity, count] (rarity)}
            <div class="flex items-center gap-2">
              <span class="w-20 shrink-0 truncate text-xs text-zinc-400">{rarity}</span>
              <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800/60">
                <div class="h-full rounded-full bg-green-500/70" style="width: {(count / maxRarity) * 100}%"></div>
              </div>
              <span class="w-6 shrink-0 text-right text-xs text-zinc-300">{count}</span>
            </div>
          {:else}
            <p class="text-xs text-zinc-500">No items in the catalog.</p>
          {/each}
        </div>
        <div class="mt-4 grid grid-cols-2 gap-4">
          <div>
            <p class="{caps} text-zinc-500">Most used</p>
            <ul class="mt-2 space-y-1.5">
              {#each data.items.top_used as item (item.id)}
                <li class="flex items-center justify-between gap-2 text-xs">
                  <span class="truncate text-zinc-300">{titleCase(item.name)}</span>
                  <span class="shrink-0 text-zinc-500">{compact.format(item.count)}×</span>
                </li>
              {:else}
                <li class="text-xs text-zinc-600">No uses in this window.</li>
              {/each}
            </ul>
          </div>
          <div>
            <p class="{caps} text-zinc-500">Most held</p>
            <ul class="mt-2 space-y-1.5">
              {#each data.items.top_owned as item (item.id)}
                <li class="flex items-center justify-between gap-2 text-xs">
                  <span class="truncate text-zinc-300">{item.name}</span>
                  <span class="shrink-0 text-zinc-500">{compact.format(item.count)}×</span>
                </li>
              {:else}
                <li class="text-xs text-zinc-600">No copies held.</li>
              {/each}
            </ul>
          </div>
        </div>
      </Card>
    </div>

    <div class="grid gap-5 lg:grid-cols-2">
      <Card flush>
        <div class="flex items-center gap-2 border-b border-zinc-800/60 p-5">
          <ScrollText class="h-4 w-4 text-amber-400" />
          <h3 class="font-display text-sm font-bold text-zinc-100">Recent rounds</h3>
        </div>
        {#if data.recent.length}
          <div class="overflow-x-auto">
            <table class="w-full min-w-[520px]">
              <thead>
                <tr class="border-b border-zinc-800/60">
                  <th class="{th} w-20">Round</th>
                  <th class={th}>Kind</th>
                  <th class="{th} w-24">State</th>
                  <th class="{th} w-20 text-right">Players</th>
                  <th class="{th} text-right">Top damage</th>
                  <th class="{th} w-28 text-right">Rewards</th>
                </tr>
              </thead>
              <tbody>
                {#each data.recent as round (round.id)}
                  <tr class="border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/20">
                    <td class="{td} font-display font-bold text-zinc-200">#{round.number}</td>
                    <td class="{td} text-zinc-400">{TYPE_LABELS[round.type] ?? round.type}</td>
                    <td class={td}><Badge tone={statusTone(round.status)}>{round.status === 'started' ? 'Running' : 'Finished'}</Badge></td>
                    <td class="{td} text-right text-zinc-400">{round.players}</td>
                    <td class="{td} text-right">
                      {#if round.top_damage_name}
                        <span class="text-zinc-300">{round.top_damage_name}</span>
                        <span class="text-zinc-500"> · {compact.format(round.top_damage)}</span>
                      {:else}
                        <span class="text-zinc-600">—</span>
                      {/if}
                    </td>
                    <td class="{td} text-right text-amber-300">{compact.format(round.reward_pool)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else}
          <p class="p-5 text-xs text-zinc-500">No rounds yet.</p>
        {/if}
      </Card>

      <Card>
        <div class="flex items-center gap-2">
          <Sparkles class="h-4 w-4 text-orange-400" />
          <h3 class="font-display text-sm font-bold text-zinc-100">Highlights</h3>
        </div>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          {#if data.highlights.biggest_damage}
            <div class="rounded-xl bg-zinc-800/30 p-3 ring-1 ring-zinc-700/40">
              <div class="flex items-center gap-2">
                <Target class="h-3.5 w-3.5 text-red-400" />
                <p class="{caps} text-zinc-500">Biggest hit</p>
              </div>
              <p class="mt-1 font-display text-lg font-extrabold text-zinc-100">{compact.format(data.highlights.biggest_damage.amount)}</p>
              <p class="truncate text-xs text-zinc-400">{data.highlights.biggest_damage.name}</p>
            </div>
          {/if}
          {#if data.highlights.richest}
            <div class="rounded-xl bg-zinc-800/30 p-3 ring-1 ring-zinc-700/40">
              <div class="flex items-center gap-2">
                <Coins class="h-3.5 w-3.5 text-amber-400" />
                <p class="{caps} text-zinc-500">Richest</p>
              </div>
              <p class="mt-1 font-display text-lg font-extrabold text-zinc-100">{compact.format(data.highlights.richest.coins)}</p>
              <p class="truncate text-xs text-zinc-400">{data.highlights.richest.name}</p>
            </div>
          {/if}
          {#if data.highlights.highest_level}
            <div class="rounded-xl bg-zinc-800/30 p-3 ring-1 ring-zinc-700/40">
              <div class="flex items-center gap-2">
                <Zap class="h-3.5 w-3.5 text-violet-400" />
                <p class="{caps} text-zinc-500">Highest level</p>
              </div>
              <p class="mt-1 font-display text-lg font-extrabold text-zinc-100">{number.format(data.highlights.highest_level.level)}</p>
              <p class="truncate text-xs text-zinc-400">{data.highlights.highest_level.name}</p>
            </div>
          {/if}
          {#if data.highlights.most_active}
            <div class="rounded-xl bg-zinc-800/30 p-3 ring-1 ring-zinc-700/40">
              <div class="flex items-center gap-2">
                <Swords class="h-3.5 w-3.5 text-emerald-400" />
                <p class="{caps} text-zinc-500">Most active</p>
              </div>
              <p class="mt-1 font-display text-lg font-extrabold text-zinc-100">
                {number.format(data.highlights.most_active.rounds)} rounds
              </p>
              <p class="truncate text-xs text-zinc-400">{data.highlights.most_active.name}</p>
            </div>
          {/if}
        </div>
      </Card>
    </div>
  </div>
{/if}
