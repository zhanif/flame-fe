<script lang="ts">
  import Toasts from '$lib/components/Toasts.svelte';
  import DashboardPage from '$lib/pages/DashboardPage.svelte';
  import DevLayout from '$lib/pages/dev/DevLayout.svelte';
  import DevLoginPage from '$lib/pages/dev/DevLoginPage.svelte';
  import GuildLayout from '$lib/pages/GuildLayout.svelte';
  import LandingPage from '$lib/pages/LandingPage.svelte';
  import PrivacyPage from '$lib/pages/PrivacyPage.svelte';
  import TermsPage from '$lib/pages/TermsPage.svelte';
  import { bot } from '$lib/stores/bot.svelte';
  import { devSession } from '$lib/stores/dev-session.svelte';
  import { router } from '$lib/stores/router.svelte';
  import { session } from '$lib/stores/session.svelte';
  import { onMount } from 'svelte';

  onMount(() => {
    bot.load();
    session.check();
  });

  // The dev portal is asked for its own cookie the first time one of its pages is opened, not on every load.
  let devChecked = false;
  $effect(() => {
    if (router.dev && !devChecked) {
      devChecked = true;
      devSession.check();
    }
  });
</script>

{#if router.dev}
  {#if devSession.loading}
    <div class="min-h-screen flex items-center justify-center bg-zinc-950" aria-hidden="true">
      <div class="w-10 h-10 rounded-full bg-zinc-800 animate-pulse"></div>
    </div>
  {:else if !devSession.user}
    <DevLoginPage />
  {:else}
    <DevLayout />
  {/if}
{:else if router.legal === 'privacy'}
  <PrivacyPage />
{:else if router.legal === 'terms'}
  <TermsPage />
{:else if session.loading}
  <div class="min-h-screen flex items-center justify-center bg-zinc-950" aria-hidden="true">
    <div class="w-10 h-10 rounded-full bg-zinc-800 animate-pulse"></div>
  </div>
{:else if !session.me}
  <LandingPage />
{:else if router.guildId}
  <GuildLayout guildId={router.guildId} />
{:else}
  <DashboardPage />
{/if}

<Toasts />
