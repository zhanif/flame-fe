<script lang="ts">
  import { Crown } from '@lucide/svelte';

  // The one mark of a paid server: a small gold crown, brighter than a plain badge. `until` adds the end of a
  // time-boxed grant as its tooltip; a permanent one needs no date.
  let { until = null }: { until?: string | null } = $props();

  const title = $derived(until ? `Premium until ${new Date(until).toLocaleDateString()}` : 'Premium server');
</script>

<span
  class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-100 ring-1 ring-amber-300/50 shadow-sm shadow-amber-500/20 whitespace-nowrap"
  style="background-image: linear-gradient(135deg, rgba(245, 158, 11, 0.32), rgba(250, 204, 21, 0.2) 50%, rgba(245, 158, 11, 0.32));"
  {title}
>
  <Crown class="w-3 h-3" />
  Premium
</span>
