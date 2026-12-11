<script lang="ts">
  import type { Snippet } from 'svelte';

  // Every panel pads `p-5`. `flush` drops it so a table can run edge to edge
  // (its cells carry the same `px-5`). `interactive` adds the hover lift for
  // cards that act like buttons or tiles in a grid. With `href` the whole panel
  // is the link, so a clickable card does not need a button inside it. `accent`
  // gives a whole panel a gold edge (a premium server) without touching the
  // surface every other panel shares.
  let {
    class: className = '',
    flush = false,
    interactive = false,
    accent = null,
    href,
    target,
    rel,
    children,
  }: {
    class?: string;
    flush?: boolean;
    interactive?: boolean;
    accent?: 'amber' | null;
    href?: string | null;
    target?: string;
    rel?: string;
    children: Snippet;
  } = $props();
</script>

<svelte:element
  this={href ? 'a' : 'div'}
  {href}
  {target}
  {rel}
  class="block rounded-2xl border shadow-sm shadow-black/10 {flush ? 'overflow-hidden' : 'p-5'} {accent === 'amber'
    ? 'border-amber-400/40 bg-amber-400/5 ring-1 ring-amber-400/15'
    : 'border-zinc-700/60 bg-zinc-900'} {interactive
    ? 'transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-black/20'
    : ''} {interactive && accent === 'amber'
    ? 'hover:border-amber-400/60 hover:bg-amber-400/10 hover:ring-amber-400/25'
    : ''} {interactive && accent !== 'amber' ? 'hover:border-orange-500/30' : ''} {className}"
>
  {@render children()}
</svelte:element>
