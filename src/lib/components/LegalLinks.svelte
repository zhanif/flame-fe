<script lang="ts">
  import { router } from '$lib/stores/router.svelte';

  // The legal pages and the owner's panel, reachable from every public or top level page.
</script>

<nav class="flex items-center gap-5" aria-label="Site">
  <button type="button" onclick={() => router.devPage('dashboard')} class="hover:text-amber-300 cursor-pointer transition-colors"
    >Dev Portal</button
  >
  <button type="button" onclick={() => router.legalPage('privacy')} class="hover:text-zinc-200 cursor-pointer transition-colors"
    >Privacy Policy</button
  >
  <button type="button" onclick={() => router.legalPage('terms')} class="hover:text-zinc-200 cursor-pointer transition-colors"
    >Terms of Service</button
  >
</nav>
