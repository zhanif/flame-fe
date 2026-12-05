<script lang="ts">
  import Card from '$lib/components/Card.svelte';
  import { td, th } from '$lib/ui';

  // The round table while its rows are on the way: the same table as the loaded one (columns, widths,
  // row height, footer), so the header and the pagination do not jump when the data arrives.
  let { rows = 5 }: { rows?: number } = $props();
</script>

<Card flush>
  <div class="overflow-x-auto">
    <table class="w-full text-sm">
      <thead>
        <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
          <th class="{th} w-16">#</th>
          <th class={th}>Type</th>
          <th class="{th} w-28">Status</th>
          <th class="{th} w-24 text-right">Players</th>
          <th class="{th} w-36">MVP by</th>
          <th class="{th} w-40">Channel</th>
          <th class="{th} w-48">Started</th>
          <th class="{th} w-12"></th>
        </tr>
      </thead>
      <tbody class="divide-y divide-zinc-800/30" aria-hidden="true">
        {#each Array(rows) as _, row (row)}
          <tr>
            <td class={td}><div class="h-3 w-6 rounded bg-zinc-800/40 animate-pulse"></div></td>
            <td class={td}>
              <div class="flex items-center gap-2.5">
                <div class="h-7 w-7 shrink-0 rounded-lg bg-zinc-800/40 animate-pulse"></div>
                <div class="h-3.5 w-24 rounded bg-zinc-800/40 animate-pulse"></div>
              </div>
            </td>
            <td class={td}><div class="h-5 w-20 rounded-md bg-zinc-800/40 animate-pulse"></div></td>
            <td class={td}><div class="ml-auto h-3 w-8 rounded bg-zinc-800/40 animate-pulse"></div></td>
            <td class={td}><div class="h-3 w-24 rounded bg-zinc-800/40 animate-pulse"></div></td>
            <td class={td}><div class="h-6 w-28 rounded-md bg-zinc-800/40 animate-pulse"></div></td>
            <td class={td}><div class="h-3 w-32 rounded bg-zinc-800/40 animate-pulse"></div></td>
            <td class={td}><div class="ml-auto h-6 w-6 rounded-md bg-zinc-800/40 animate-pulse"></div></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <div class="border-t border-zinc-800/40 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3" aria-hidden="true">
    <div class="h-3 w-16 rounded bg-zinc-800/40 animate-pulse"></div>
    <div class="flex flex-wrap items-center gap-3">
      <div class="h-7 w-20 rounded-lg bg-zinc-800/40 animate-pulse"></div>
      <div class="h-7 w-44 rounded-lg bg-zinc-800/40 animate-pulse"></div>
    </div>
  </div>
</Card>
