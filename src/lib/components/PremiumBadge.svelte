<script lang="ts">
  import { Crown } from '@lucide/svelte';

  // The one mark of a paid server. The full chip says "Premium" in words; `compact` keeps only the
  // gold crown, for a panel that already carries the colour. `until` is the tooltip of a time-boxed
  // grant; a permanent one needs no date.
  let { until = null, compact = false }: { until?: string | null; compact?: boolean } = $props();

  const title = $derived(until ? `Premium until ${new Date(until).toLocaleDateString()}` : 'Premium server');
</script>

{#if compact}
  <span class="inline-flex shrink-0 text-amber-300" {title}>
    <Crown class="w-3.5 h-3.5" />
  </span>
{:else}
  <span
    class="inline-flex items-center gap-1 rounded-md bg-amber-400/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-300 ring-1 ring-amber-400/30 whitespace-nowrap"
    {title}
  >
    <Crown class="w-3 h-3" />
    Premium
  </span>
{/if}
