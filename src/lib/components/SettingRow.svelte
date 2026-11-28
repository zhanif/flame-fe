<script lang="ts">
  import type { Snippet } from 'svelte';

  // One setting of a settings card: what it is and what it does on the left, the control on the
  // right. On a narrow screen the control drops under the text. Rows are separated by a thin line.
  // `chips` are the short facts of a setting (its range, its default) as small tags under the hint, so the hint can stay one sentence.
  // Pass `hintSnippet` instead of `hint` when the hint needs a styled piece (a command pill).
  // `caption` sets the title as a small uppercase grey label instead of a white heading.
  let {
    title,
    hint,
    hintSnippet,
    chips = [],
    error = false,
    variant = 'default',
    children,
  }: {
    title: string;
    hint?: string;
    hintSnippet?: Snippet;
    chips?: string[];
    error?: boolean;
    variant?: 'default' | 'caption';
    children: Snippet;
  } = $props();
</script>

<div
  class="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 border-b border-zinc-800/40 last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
>
  <div class="min-w-0 sm:max-w-md">
    <p
      class={variant === 'caption'
        ? 'text-[11px] font-semibold uppercase tracking-wider text-zinc-400'
        : 'text-sm font-semibold text-zinc-100'}
    >
      {title}
    </p>
    {#if hintSnippet}
      <p class="mt-1 text-xs leading-relaxed {error ? 'text-red-400' : 'text-zinc-500'}">{@render hintSnippet()}</p>
    {:else if hint}
      <p class="mt-1 text-xs leading-relaxed {error ? 'text-red-400' : 'text-zinc-500'}">{hint}</p>
    {/if}
    {#if chips.length}
      <div class="mt-2 flex flex-wrap gap-1.5">
        {#each chips as chip (chip)}<span class="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-400 ring-1 ring-zinc-700/60"
            >{chip}</span
          >{/each}
      </div>
    {/if}
  </div>
  <div class="w-full sm:w-80 shrink-0">{@render children()}</div>
</div>
