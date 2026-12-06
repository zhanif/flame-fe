<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade, scale } from 'svelte/transition';

  // `wide` is a comfortable dialog; `full` fills the viewport for something meant to be looked at whole, such as
  // the tournament bracket.
  let {
    show,
    onClose,
    wide = false,
    full = false,
    children,
  }: { show: boolean; onClose: () => void; wide?: boolean; full?: boolean; children: Snippet } = $props();

  const WIDTH = {
    plain: 'max-w-md mx-5',
    wide: 'max-w-4xl mx-5',
    full: 'h-full max-w-none',
  } as const;

  const size = $derived(full ? 'full' : wide ? 'wide' : 'plain');
</script>

<svelte:window onkeydown={e => show && e.key === 'Escape' && onClose()} />

{#if show}
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm {full ? 'p-4' : ''}"
    role="presentation"
    onclick={onClose}
    transition:fade={{ duration: 150 }}
  >
    <div
      class="w-full {WIDTH[size]} p-5 rounded-2xl bg-zinc-900 ring-1 ring-zinc-700/60 shadow-xl shadow-black/30 {full
        ? 'flex flex-col'
        : ''}"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      onclick={e => e.stopPropagation()}
      onkeydown={e => e.stopPropagation()}
      transition:scale|global={{ start: 0.96, duration: 180 }}
    >
      {@render children()}
    </div>
  </div>
{/if}
