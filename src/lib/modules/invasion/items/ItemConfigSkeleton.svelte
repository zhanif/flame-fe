<script lang="ts">
  import Card from '$lib/components/Card.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import { itemConfigSection, type ItemConfigSection } from '$lib/modules/invasion/items/item-config';

  // The content panel of one item-configuration section while its definitions are on the way: the heading
  // (straight from the section list) over the shape of whatever it will hold.
  let { section, isAdmin }: { section: ItemConfigSection; isAdmin: boolean } = $props();

  const info = $derived(itemConfigSection(section));
  // The effect and element panels share one fixed height, so their skeletons do too and the page does
  // not jump by a card's worth when the definitions land.
  const tall = $derived(section === 'effect' || section === 'affinity');
</script>

<Card class={tall ? 'flex h-[calc(100vh-15.75rem)] min-h-[28rem] flex-col' : ''}>
  <SectionTitle icon={info.icon} title={info.label} />

  {#if section === 'general'}
    <div class="mt-4">
      <div class="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div class="min-w-0 space-y-2 sm:max-w-md">
          <div class="h-4 w-48 rounded bg-zinc-800/40 animate-pulse"></div>
          <div class="h-3 w-64 rounded bg-zinc-800/30 animate-pulse"></div>
        </div>
        <div class="h-9 w-32 shrink-0 rounded-lg bg-zinc-800/40 animate-pulse"></div>
      </div>
    </div>
    <div class="mt-5 flex justify-end border-t border-zinc-800/40 pt-4">
      <div class="h-8 w-32 rounded-lg bg-zinc-800/40 animate-pulse"></div>
    </div>
  {:else if section === 'effect'}
    <div class="mt-4 min-h-0 flex-1 space-y-4 overflow-hidden">
      {#each [0, 1, 2] as group (group)}
        <div>
          <div class="mb-1.5 flex items-center gap-2 px-1">
            <div class="h-5 w-20 rounded-md bg-zinc-800/40 animate-pulse"></div>
            <div class="h-px flex-1 bg-zinc-800/40"></div>
          </div>
          <div class="divide-y divide-zinc-800/40 overflow-hidden rounded-xl bg-zinc-900/40">
            {#each [0, 1, 2] as row (row)}
              <div class="flex items-center gap-2.5 px-2.5 py-2">
                <div class="h-8 w-8 shrink-0 rounded-lg bg-zinc-800/40 animate-pulse"></div>
                <div class="min-w-0 flex-1 space-y-1.5">
                  <div class="h-4 w-40 rounded bg-zinc-800/40 animate-pulse"></div>
                  <div class="h-3 w-full max-w-sm rounded bg-zinc-800/30 animate-pulse"></div>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {:else if section === 'rarity'}
    <div class="mt-4 divide-y divide-zinc-800/40">
      {#each Array(6) as _}
        <div class="px-1 py-3">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div class="h-4 w-32 rounded bg-zinc-800/40 animate-pulse"></div>
            <div class="grid w-full grid-cols-2 gap-x-4 gap-y-1 sm:ml-auto sm:w-auto sm:grid-cols-[4rem_3rem_5rem_4rem]">
              {#each [0, 1, 2, 3] as n (n)}
                <div class="flex items-center gap-1.5">
                  <div class="h-3.5 w-3.5 shrink-0 rounded bg-zinc-800/40 animate-pulse"></div>
                  <div class="h-3 w-8 rounded bg-zinc-800/30 animate-pulse"></div>
                </div>
              {/each}
            </div>
            {#if isAdmin}
              <div class="flex shrink-0 gap-1">
                {#each [0, 1] as n (n)}<div class="h-7 w-7 rounded-lg bg-zinc-800/40 animate-pulse"></div>{/each}
              </div>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="mt-4 divide-y divide-zinc-800/40">
      {#each Array(6) as _}
        <div class="px-1 py-3">
          <div class="flex items-center gap-3">
            <div class="min-w-0 flex-1 space-y-1.5">
              <div class="h-4 w-40 rounded bg-zinc-800/40 animate-pulse"></div>
              <div class="h-3 w-24 rounded bg-zinc-800/30 animate-pulse"></div>
            </div>
            {#if isAdmin}
              <div class="flex shrink-0 gap-1">
                {#each [0, 1] as n (n)}<div class="h-7 w-7 rounded-lg bg-zinc-800/40 animate-pulse"></div>{/each}
              </div>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</Card>
