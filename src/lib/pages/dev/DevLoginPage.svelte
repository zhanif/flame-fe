<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Input from '$lib/components/Input.svelte';
  import LegalLinks from '$lib/components/LegalLinks.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import Tile from '$lib/components/Tile.svelte';
  import { bot } from '$lib/stores/bot.svelte';
  import { devSession } from '$lib/stores/dev-session.svelte';
  import { router } from '$lib/stores/router.svelte';
  import { label } from '$lib/ui';
  import { ArrowLeft, Eye, EyeOff, Flame, KeyRound, ShieldCheck, User } from '@lucide/svelte';

  let username = $state('');
  let password = $state('');
  let reveal = $state(false);
  let busy = $state(false);
  let error = $state('');

  async function submit() {
    if (busy) return;
    error = '';
    busy = true;
    try {
      await devSession.login(username, password);
      router.devPage('dashboard');
    } catch (e: any) {
      error = e?.message ?? 'Could not sign in';
    } finally {
      busy = false;
    }
  }
</script>

<div class="min-h-screen flex flex-col bg-zinc-950">
  <header class="flex items-center justify-between gap-3 px-5 h-16">
    <button
      type="button"
      onclick={() => router.home()}
      class="flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
    >
      <ArrowLeft class="w-4 h-4" /> Back to the dashboard
    </button>
    <ThemeToggle />
  </header>

  <main class="flex-1 flex items-center justify-center px-5 py-10">
    <div class="relative w-full max-w-sm">
      <div class="pointer-events-none absolute -inset-x-10 -top-16 h-40 rounded-full bg-orange-500/10 blur-3xl" aria-hidden="true"></div>

      <div class="relative rounded-2xl border border-zinc-700/60 bg-zinc-900 p-7 shadow-xl shadow-black/30">
        <div class="flex flex-col items-center text-center">
          <Tile icon={Flame} tone="orange" size="lg" />
          <h1 class="mt-4 font-display text-2xl font-extrabold tracking-tight text-zinc-100">Dev Portal</h1>
          <p class="mt-1.5 text-xs leading-relaxed text-zinc-500">
            Owner access only. Uses its own account, apart from the Discord dashboard.
          </p>
        </div>

        <form class="mt-7 space-y-4" onsubmit={e => (e.preventDefault(), submit())}>
          <div>
            <label for="dev-username" class={label}>Username</label>
            <Input id="dev-username" bind:value={username} icon={User} autocomplete="username" autocapitalize="none" spellcheck={false} />
          </div>

          <div>
            <label for="dev-password" class={label}>Password</label>
            <div class="relative">
              <KeyRound class="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                id="dev-password"
                bind:value={password}
                type={reveal ? 'text' : 'password'}
                autocomplete="current-password"
                class="!pl-9 !pr-10"
              />
              <button
                type="button"
                onclick={() => (reveal = !reveal)}
                class="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-zinc-500 hover:text-zinc-200 cursor-pointer transition-colors"
                aria-label={reveal ? 'Hide password' : 'Show password'}
                title={reveal ? 'Hide password' : 'Show password'}
              >
                {#if reveal}<EyeOff class="w-4 h-4" />{:else}<Eye class="w-4 h-4" />{/if}
              </button>
            </div>
          </div>

          {#if error}
            <p class="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300 ring-1 ring-red-500/25" role="alert">{error}</p>
          {/if}

          <Button variant="primary" class="w-full !h-9" disabled={busy || !username.trim() || !password}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p class="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-zinc-600">
          <ShieldCheck class="w-3.5 h-3.5" /> Every attempt is recorded.
        </p>
      </div>
    </div>
  </main>

  <footer class="px-5 py-6 border-t border-zinc-800/50">
    <div class="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
      <p>&copy; {new Date().getFullYear()} {bot.name}. Not affiliated with Discord.</p>
      <LegalLinks />
    </div>
  </footer>
</div>
