<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Emoji from '$lib/components/Emoji.svelte';
  import { label as labelToken } from '$lib/ui';
  import { ImageUp, X } from '@lucide/svelte';

  // An image field that is uploaded instead of typed: the picked emoji, its mention and a browse/change
  // badge in one control, plus a clear button when `onClear` is given. The picking window belongs to the
  // caller, so the same field serves a rarity, an element and a system rank.
  let {
    label,
    value = '',
    hint = '',
    disabled = false,
    onOpen,
    onClear,
  }: {
    label: string;
    value?: string;
    hint?: string;
    disabled?: boolean;
    onOpen: () => void;
    onClear?: () => void;
  } = $props();
</script>

<div class="min-w-0">
  <span class={labelToken}>{label}</span>
  <div class="flex items-center gap-2">
    <button
      type="button"
      class="group flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-950/40 px-2 text-left transition hover:border-orange-500/50 hover:bg-orange-500/5 disabled:cursor-not-allowed disabled:opacity-60"
      onclick={onOpen}
      {disabled}
      title={hint}
      aria-label={label}
    >
      <span class="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md bg-zinc-800/70">
        {#if value}
          <Emoji emoji={{ raw: null, discord: value }} size="h-4 w-4" />
        {:else}
          <ImageUp class="h-3.5 w-3.5 text-zinc-500 transition group-hover:text-orange-400" />
        {/if}
      </span>
      <span class="min-w-0 flex-1 truncate text-xs {value ? 'text-zinc-300' : 'text-zinc-500 transition group-hover:text-zinc-300'}"
        >{value || 'Upload an image'}</span
      >
      <span
        class="flex h-5 shrink-0 items-center gap-1 rounded-md bg-zinc-800/70 px-1.5 text-[10px] font-semibold text-zinc-400 transition group-hover:bg-orange-500/15 group-hover:text-orange-300"
      >
        <ImageUp class="h-3 w-3" />
        {value ? 'Change' : 'Browse'}
      </span>
    </button>
    {#if value && onClear}
      <Button variant="ghost" size="icon" onclick={onClear} aria-label="Remove {label}" title="Remove">
        <X class="h-3.5 w-3.5" />
      </Button>
    {/if}
  </div>
</div>
