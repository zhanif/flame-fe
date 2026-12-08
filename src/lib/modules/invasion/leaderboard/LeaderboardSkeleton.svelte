<script lang="ts">
  import Card from '$lib/components/Card.svelte';

  // The leaderboard while the server's answer is on the way: the KPI strip, the ranking table and the
  // panels under it, laid out the way they will land.
</script>

<div class="space-y-5" aria-hidden="true">
  <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
    {#each [0, 1, 2, 3, 4] as n (n)}
      <Card class="relative overflow-hidden">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 space-y-2">
            <div class="h-3 w-16 rounded bg-zinc-800/40 animate-pulse"></div>
            <div class="h-7 w-14 rounded bg-zinc-800/40 animate-pulse"></div>
            <div class="h-2.5 w-20 rounded bg-zinc-800/30 animate-pulse"></div>
          </div>
          <div class="h-10 w-10 shrink-0 rounded-xl bg-zinc-800/40 animate-pulse"></div>
        </div>
      </Card>
    {/each}
  </div>

  <Card flush>
    <div class="flex items-center justify-between gap-3 border-b border-zinc-800/60 p-5">
      <div class="h-4 w-40 rounded bg-zinc-800/40 animate-pulse"></div>
      <div class="h-7 w-64 rounded-lg bg-zinc-800/30 animate-pulse"></div>
    </div>
    <div class="space-y-3 p-5">
      {#each [0, 1, 2, 3, 4] as n (n)}
        <div class="flex items-center gap-3">
          <div class="h-8 w-8 rounded-full bg-zinc-800/40 animate-pulse"></div>
          <div class="h-3 flex-1 rounded bg-zinc-800/30 animate-pulse"></div>
          <div class="h-3 w-16 rounded bg-zinc-800/40 animate-pulse"></div>
        </div>
      {/each}
    </div>
  </Card>

  <div class="grid gap-5 lg:grid-cols-2">
    {#each [0, 1] as n (n)}
      <Card>
        <div class="h-4 w-32 rounded bg-zinc-800/40 animate-pulse"></div>
        <div class="mt-4 h-36 rounded-xl bg-zinc-800/20 animate-pulse"></div>
      </Card>
    {/each}
  </div>

  <div class="grid gap-5 lg:grid-cols-2">
    {#each [0, 1] as n (n)}
      <Card>
        <div class="h-4 w-28 rounded bg-zinc-800/40 animate-pulse"></div>
        <div class="mt-4 space-y-2">
          {#each [0, 1, 2] as row (row)}
            <div class="h-3 rounded bg-zinc-800/30 animate-pulse"></div>
          {/each}
        </div>
      </Card>
    {/each}
  </div>
</div>
