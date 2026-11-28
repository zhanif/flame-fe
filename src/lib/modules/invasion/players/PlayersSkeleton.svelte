<script lang="ts">
  import Card from '$lib/components/Card.svelte';
  import ControlSkeleton from '$lib/components/ControlSkeleton.svelte';
  import PlayersTableSkeleton from '$lib/modules/invasion/players/PlayersTableSkeleton.svelte';

  // The Players tab while the module list is still loading: the count and the Add button over the table,
  // and the filter panel beside it, in the same two columns as the tab itself.
  let { isAdmin }: { isAdmin: boolean } = $props();
</script>

<div class="space-y-5" aria-hidden="true">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="h-3 w-16 rounded bg-zinc-800/40 animate-pulse"></div>
    <div class="flex flex-wrap items-center gap-2">
      {#if isAdmin}<ControlSkeleton class="w-28" />{/if}
    </div>
  </div>

  <div class="grid items-start gap-3 lg:grid-cols-[17rem_1fr]">
    <div class="min-w-0 lg:col-start-2 lg:row-start-1">
      <PlayersTableSkeleton />
    </div>

    <Card class="lg:col-start-1 lg:row-start-1">
      <div class="h-4 w-14 rounded bg-zinc-800/40 animate-pulse"></div>
      <div class="mt-4 space-y-3">
        <ControlSkeleton class="w-full" />
        <ControlSkeleton class="w-full" />
      </div>
    </Card>
  </div>
</div>
