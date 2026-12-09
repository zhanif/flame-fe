<script lang="ts">
  import ActorCell from '$lib/components/ActorCell.svelte';
  import Badge from '$lib/components/Badge.svelte';
  import Button from '$lib/components/Button.svelte';
  import Card from '$lib/components/Card.svelte';
  import ChannelPicker from '$lib/components/ChannelPicker.svelte';
  import EmptyState from '$lib/components/EmptyState.svelte';
  import InfoPanel, { type InfoStep } from '$lib/components/InfoPanel.svelte';
  import WarningBanner from '$lib/components/WarningBanner.svelte';
  import Input from '$lib/components/Input.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import PageHeader from '$lib/components/PageHeader.svelte';
  import Pagination from '$lib/components/Pagination.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import SaveButton from '$lib/components/SaveButton.svelte';
  import Select from '$lib/components/Select.svelte';
  import SettingRow from '$lib/components/SettingRow.svelte';
  import Tabs from '$lib/components/Tabs.svelte';
  import TableSkeleton from '$lib/components/TableSkeleton.svelte';
  import { api, type DiscordChannel, type QuoteEntry } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import { urlNumber, urlParam } from '$lib/utils/url-param';
  import { label, td, th } from '$lib/ui';
  import { Info, Megaphone, Quote, ScrollText, Search, Settings, Trash2 } from '@lucide/svelte';
  import { onMount, untrack } from 'svelte';

  let { guildId, isAdmin }: { guildId: string; isAdmin: boolean } = $props();

  let info = $state(false);
  // The hint follows the tab: each one explains what is in front of the person, not the whole module.
  const HINTS: Record<string, { title: string; steps: InfoStep[] }> = {
    quotes: {
      title: 'How quotes are made',
      steps: [
        {
          text: 'Quoting a message saves it as a numbered quote: its text, its author, who quoted it and a link back to the original. A message can only be quoted once.',
        },
        { text: 'Every quote is listed here, newest first, with its author and who quoted it.' },
        {
          text: 'Deleting a quote needs a reason. It is not erased: its number is never reused, the same message cannot be quoted again, and its card and published copies are removed from Discord. Each deletion is kept in the audit log.',
        },
      ],
    },
    settings: {
      title: 'How publishing works',
      steps: [
        { text: 'When a message is quoted, the bot posts the quote as a card where it was quoted.' },
        {
          text: 'With a publish channel set, the card is posted there too. Every published copy is remembered, so deleting the quote removes the copies as well.',
        },
        {
          text: 'Without one (Not published), quotes stay only where they were made. Only new quotes are affected; the ones already published stay.',
        },
      ],
    },
  };
  // Where the person is lives in the address: the tab and the page.
  const tabParam = urlParam('tab', 'quotes');
  const tab = $derived(tabParam.value);
  const pageParam = urlNumber('page');
  const page = $derived(pageParam.value);
  const hint = $derived(HINTS[tab] ?? HINTS.quotes);

  let quotes: QuoteEntry[] = $state([]);
  let limit = $state(10);
  let total = $state(0);
  let statusFilter = $state('');
  let search = $state('');
  let loading = $state(true);
  let loaded = $state(false);

  let logTarget: QuoteEntry | null = $state(null);
  let deleteTarget: QuoteEntry | null = $state(null);
  let deleteReason = $state('');
  let deleting = $state(false);

  let channels: DiscordChannel[] = $state([]);
  let publishChannel = $state('');
  let savedChannel = $state('');
  let dailyLimit = $state(3);
  let savedDailyLimit = $state(3);
  let savingSettings = $state(false);
  let settingsLoaded = $state(false);
  let warnings: string[] = $state([]);

  const dirty = $derived(publishChannel !== savedChannel || Number(dailyLimit) !== savedDailyLimit);

  const cell = td.replace('h-11', 'h-14');

  const when = (ts: string) => new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  async function loadQuotes() {
    loading = true;
    try {
      const res = await api.quotes(guildId, { page, limit, status: statusFilter, search: search || undefined });
      quotes = res.quotes;
      total = res.pagination.total;
      loaded = true;
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      loading = false;
    }
  }

  function openDelete(quote: QuoteEntry) {
    deleteTarget = quote;
    deleteReason = '';
  }
  function closeDelete() {
    if (!deleting) deleteTarget = null;
  }

  async function confirmDelete() {
    if (!deleteTarget || !deleteReason.trim()) return;
    deleting = true;
    try {
      const res = await api.deleteQuote(guildId, deleteTarget.id, deleteReason.trim());
      deleteTarget = null;
      toast(
        res.failed ? 'info' : 'success',
        `Quote #${res.number} deleted`,
        res.failed ? `${res.failed} Discord message${res.failed === 1 ? '' : 's'} could not be removed.` : undefined,
      );
      await loadQuotes();
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      deleting = false;
    }
  }

  async function saveSettings() {
    if (savingSettings) return;
    const limit = Number(dailyLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      toast('error', 'The daily limit must be a whole number from 1 to 100');
      return;
    }

    savingSettings = true;
    try {
      if (publishChannel !== savedChannel) {
        const saved = await api.updateQuoteSettings(guildId, publishChannel || null);
        savedChannel = publishChannel = saved.publish_channel_id ?? '';
        warnings = saved.warnings;
      }
      if (limit !== savedDailyLimit) {
        const saved = await api.updateQuoteDailyLimit(guildId, limit);
        savedDailyLimit = dailyLimit = saved.daily_limit;
        warnings = saved.warnings;
      }
      toast('success', 'Settings saved');
    } catch (e: any) {
      publishChannel = savedChannel;
      dailyLimit = savedDailyLimit;
      toast('error', e.message);
    } finally {
      savingSettings = false;
    }
  }

  onMount(async () => {
    const [settings, list] = await Promise.allSettled([api.quoteSettings(guildId), api.channels(guildId)]);
    if (list.status === 'fulfilled') channels = list.value;
    if (settings.status === 'fulfilled') {
      savedChannel = publishChannel = settings.value.publish_channel_id ?? '';
      savedDailyLimit = dailyLimit = settings.value.daily_limit;
      warnings = settings.value.warnings;
    }
    settingsLoaded = true;
  });

  // The quotes are read whenever the page (or the size of a page) changes, the browser's Back included.
  $effect(() => {
    void [page, limit, statusFilter, search];
    untrack(() => void loadQuotes());
  });
  const goTo = (p: number) => (pageParam.value = p);
  function setLimit(l: number) {
    limit = l;
    pageParam.value = 1;
  }
</script>

<PageHeader module="quotes" description="Memorable messages of this server" />

<div class="space-y-5">
  <div class="flex items-center justify-between gap-3 flex-wrap">
    <Tabs
      bind:value={tabParam.value}
      tabs={[
        { id: 'quotes', label: 'Quotes', icon: Quote, count: loaded ? total : null },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]}
    />
    {#if tab === 'settings'}
      <SaveButton onclick={saveSettings} disabled={!isAdmin || !dirty} saving={savingSettings} />
    {:else}
      <Button variant="secondary" onclick={() => (info = !info)} aria-expanded={info}><Info class="w-3.5 h-3.5" />Info</Button>
    {/if}
  </div>

  {#if tab !== 'settings'}
    <InfoPanel show={info} title={hint.title} tone="cyan" steps={hint.steps} />
  {/if}

  <WarningBanner {warnings} />

  {#if tab === 'settings'}
    <Card>
      <SectionTitle icon={Megaphone} title="Settings" class="mb-5" />
      {#if !settingsLoaded}
        <div class="space-y-5" aria-hidden="true">
          {#each Array(2) as _}
            <div class="flex items-center justify-between gap-8">
              <div class="space-y-2">
                <div class="h-3.5 w-32 rounded bg-zinc-700/40 animate-pulse"></div>
                <div class="h-2.5 w-64 rounded bg-zinc-800/40 animate-pulse"></div>
              </div>
              <div class="h-9 w-56 rounded-lg bg-zinc-800/40 animate-pulse"></div>
            </div>
          {/each}
        </div>
      {:else}
        <SettingRow
          title="Publish channel"
          hint="Where new quotes are posted. Pick Not published to stop posting them. A locked thread is fine as long as I can manage threads there."
        >
          <ChannelPicker
            {channels}
            bind:value={publishChannel}
            none="Not published"
            label="Publish channel"
            disabled={!isAdmin}
            class="w-full"
          />
        </SettingRow>

        <SettingRow
          title="Daily limit per member"
          hint="How many quotes one member can create each day. The day follows the server's timezone."
          chips={['1 to 100', 'Default 3']}
        >
          <div class="sm:flex sm:justify-end">
            <Input
              type="number"
              min="1"
              max="100"
              bind:value={dailyLimit}
              disabled={!isAdmin}
              aria-label="Daily limit per member"
              class="w-32"
            />
          </div>
        </SettingRow>
      {/if}
    </Card>
  {:else}
    <div class="mb-3 flex items-center gap-2">
      <Select
        bind:value={statusFilter}
        onchange={() => (pageParam.value = 1)}
        placeholder="All"
        label="Status"
        defaulted
        options={[
          { value: 'active', label: 'Active' },
          { value: 'deleted', label: 'Deleted' },
        ]}
        class="w-36 shrink-0"
      />
      <Input
        placeholder="Search..."
        icon={Search}
        bind:value={search}
        oninput={() => (pageParam.value = 1)}
        class="min-w-0 flex-1 sm:flex-none sm:w-64"
      />
    </div>

    {#if loaded && total === 0}
      {#if statusFilter || search.trim()}
        <EmptyState kind="search" title="No quotes match" description="Try another search or another status." />
      {:else}
        <EmptyState
          kind="quote"
          title="No quotes yet"
          description="Right-click a message, choose Apps, then Quote to make the first one."
        />
      {/if}
    {:else}
      <Card flush>
        {#if !loaded}
          <TableSkeleton
            columns={['w-16', 'flex-1', 'w-64', 'w-64', 'w-36', 'w-36', 'w-16']}
            headings={['#', 'Quote', 'Author', 'Quoted by', 'Quoted', 'Status', '']}
            kinds={['bar', 'bar', 'actor', 'actor', 'bar', 'pill', 'action']}
            rows={5}
            rowHeight="h-14"
          />
        {:else}
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-zinc-800/40 bg-zinc-800/20">
                <th class="{th} w-16">#</th>
                <th class={th}>Quote</th>
                <th class="{th} w-64">Author</th>
                <th class="{th} w-64">Quoted by</th>
                <th class="{th} w-36">Quoted</th>
                <th class="{th} w-36">Status</th>
                <th class="{th} w-16"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-zinc-800/30">
              {#each quotes as quote (quote.id)}
                <tr class="hover:bg-zinc-800/30 transition-colors">
                  <td class="{cell} text-zinc-500">{quote.number}</td>
                  <td class="{cell} text-zinc-200"><span class="line-clamp-2">{quote.content}</span></td>
                  <td class={cell}
                    >{#if quote.author}<ActorCell actor={quote.author} />{/if}</td
                  >
                  <td class={cell}
                    >{#if quote.creator}<ActorCell actor={quote.creator} />{/if}</td
                  >
                  <td class="{cell} text-zinc-500 whitespace-nowrap">{when(quote.created_at)}</td>
                  <td class={cell}>
                    {#if quote.deleted}
                      <Badge tone="danger">Deleted</Badge>
                    {:else}
                      <Badge tone={quote.published ? 'success' : 'neutral'}>{quote.published ? 'Published' : 'Not published'}</Badge>
                    {/if}
                  </td>
                  <td class="{cell} text-right">
                    {#if quote.deleted}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Deletion log of quote {quote.number}"
                        onclick={() => (logTarget = quote)}
                      >
                        <ScrollText class="w-3.5 h-3.5" />
                      </Button>
                    {:else}
                      <Button variant="ghost" size="icon" aria-label="Delete quote {quote.number}" onclick={() => openDelete(quote)}>
                        <Trash2 class="w-3.5 h-3.5 text-red-400" />
                      </Button>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
          <Pagination {page} {limit} {total} onPage={goTo} onLimit={setLimit} disabled={loading} />
        {/if}
      </Card>
    {/if}
  {/if}
</div>

<Modal show={!!logTarget} onClose={() => (logTarget = null)}>
  {#if logTarget}
    <h3 class="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
      <ScrollText class="w-4 h-4 shrink-0 text-red-400" />Quote #{logTarget.number} deleted
    </h3>
    <span class="{label} mt-4">Reason for deletion</span>
    <p class="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap break-words">{logTarget.delete_reason ?? 'No reason recorded'}</p>
    <div class="grid grid-cols-2 gap-4 mt-4">
      <div>
        <span class={label}>Deleted by</span>
        {#if logTarget.deleted_by}<ActorCell actor={logTarget.deleted_by} />{:else}<span class="text-sm text-zinc-500">Unknown</span>{/if}
      </div>
      <div>
        <span class={label}>Deleted</span>
        <span class="text-sm text-zinc-300">{logTarget.deleted_at ? when(logTarget.deleted_at) : ''}</span>
      </div>
    </div>
    <div class="flex justify-end mt-5">
      <Button variant="secondary" onclick={() => (logTarget = null)}>Close</Button>
    </div>
  {/if}
</Modal>

<Modal show={!!deleteTarget} onClose={closeDelete}>
  {#if deleteTarget}
    <h3 class="flex items-center gap-2 font-display text-base font-bold text-zinc-100">
      <Trash2 class="w-4 h-4 shrink-0 text-red-400" />Delete quote #{deleteTarget.number}?
    </h3>
    <p class="text-xs text-zinc-400 mt-3 leading-relaxed">
      The quote is marked as deleted and its messages on Discord are removed, including the card and every published copy. The message
      cannot be quoted again.
    </p>
    <span class="{label} mt-4">Reason</span>
    <Input bind:value={deleteReason} maxlength={300} placeholder="Why is this quote being deleted?" aria-label="Reason" />
    <div class="flex justify-end gap-2 mt-5">
      <Button variant="ghost" onclick={closeDelete}>Cancel</Button>
      <Button variant="danger" onclick={confirmDelete} disabled={deleting || !deleteReason.trim()}>
        {deleting ? 'Deleting…' : 'Delete'}
      </Button>
    </div>
  {/if}
</Modal>
