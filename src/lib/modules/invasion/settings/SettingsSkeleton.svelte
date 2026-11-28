<script lang="ts">
  import Card from '$lib/components/Card.svelte';
  import ControlSkeleton from '$lib/components/ControlSkeleton.svelte';

  // The settings layout while the config loads: the grouped section column on the left, and the open
  // panel on the right with its own Save row.
</script>

<div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]" aria-hidden="true">
  <Card>
    <div class="space-y-3">
      <div class="h-8 rounded-lg bg-zinc-800/40 animate-pulse"></div>
      <div>
        <div class="mx-3 h-3 w-12 rounded bg-zinc-800/30 animate-pulse"></div>
        <div class="mt-1 space-y-1.5">
          {#each [0, 1, 2, 3] as n (n)}
            <div class="h-8 rounded-lg bg-zinc-800/40 animate-pulse"></div>
          {/each}
        </div>
      </div>
      <div>
        <div class="mx-3 h-3 w-16 rounded bg-zinc-800/30 animate-pulse"></div>
        <div class="mt-1 space-y-1.5">
          <div class="h-8 rounded-lg bg-zinc-800/40 animate-pulse"></div>
        </div>
      </div>
    </div>
  </Card>

  <Card>
    <div class="flex items-start justify-between gap-3">
      <div class="space-y-2">
        <div class="h-3.5 w-32 rounded bg-zinc-800/40 animate-pulse"></div>
        <div class="h-3 w-56 max-w-full rounded bg-zinc-800/30 animate-pulse"></div>
      </div>
      <ControlSkeleton class="w-32" h="h-8" />
    </div>
    <div class="mt-4">
      {#each [0, 1, 2, 3] as n (n)}
        <div
          class="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 border-b border-zinc-800/40 last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
        >
          <div class="min-w-0 space-y-2 sm:max-w-md">
            <div class="h-3.5 w-32 rounded bg-zinc-800/40 animate-pulse"></div>
            <div class="h-3 w-full max-w-xs rounded bg-zinc-800/30 animate-pulse"></div>
          </div>
          <ControlSkeleton class="w-full sm:w-72" h="h-9" />
        </div>
      {/each}
    </div>
  </Card>
</div>
