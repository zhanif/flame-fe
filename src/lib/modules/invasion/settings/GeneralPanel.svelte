<script lang="ts">
  import Card from '$lib/components/Card.svelte';
  import ChannelPicker from '$lib/components/ChannelPicker.svelte';
  import Combobox from '$lib/components/Combobox.svelte';
  import RoleSelect from '$lib/components/RoleSelect.svelte';
  import SaveButton from '$lib/components/SaveButton.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import SettingRow from '$lib/components/SettingRow.svelte';
  import Toggle from '$lib/components/Toggle.svelte';
  import { api } from '$lib/api/endpoints';
  import type { DiscordChannel, DiscordRole, InvasionChannelType, InvasionConfig } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import { Hash, MessagesSquare, Server } from '@lucide/svelte';
  import { onMount, untrack } from 'svelte';

  // Where rounds live (tagged forum threads, or one channel), the tag that marks a round, the participant
  // role, and the economy freeze. The levelling and starting-coins settings live on their own panels.
  let {
    guildId,
    config,
    isAdmin,
    onSaved,
  }: {
    guildId: string;
    config: InvasionConfig;
    isAdmin: boolean;
    onSaved: (config: InvasionConfig) => void;
  } = $props();

  let channels: DiscordChannel[] = $state([]);
  let roles: DiscordRole[] = $state([]);
  let loaded = $state(false);
  let saving = $state(false);

  let channelType = $state<InvasionChannelType>(untrack(() => config.channel_type));
  let channelId = $state(untrack(() => config.channel_id ?? ''));
  let activeTagId = $state(untrack(() => config.active_tag_id ?? ''));
  let participant = $state(untrack(() => config.participant_role_id ?? ''));
  let freeze = $state(untrack(() => config.freeze_transactions));
  let sticky = $state(untrack(() => config.sticky_message));

  const forumTags = $derived(channels.find(c => c.id === channelId)?.tags ?? []);
  const tagOptions = $derived([{ value: '', label: 'No tag' }, ...forumTags.map(tag => ({ value: tag.id, label: tag.name }))]);

  const dirty = $derived(
    channelType !== config.channel_type ||
      channelId !== (config.channel_id ?? '') ||
      activeTagId !== (config.active_tag_id ?? '') ||
      participant !== (config.participant_role_id ?? '') ||
      freeze !== config.freeze_transactions ||
      sticky !== config.sticky_message,
  );

  // Switching the type drops the picked channel: a forum is not a channel, and the other way round.
  let lastType = untrack(() => config.channel_type);
  $effect(() => {
    if (channelType !== lastType) {
      lastType = channelType;
      channelId = '';
    }
  });

  // A tag belongs to one forum: drop it when the forum changes or when its tags are not loaded yet.
  $effect(() => {
    if (loaded && activeTagId && !forumTags.some(tag => tag.id === activeTagId)) activeTagId = '';
  });

  onMount(async () => {
    const [channelList, roleList] = await Promise.allSettled([api.channels(guildId), api.roles(guildId)]);
    if (channelList.status === 'fulfilled') channels = channelList.value;
    if (roleList.status === 'fulfilled') roles = roleList.value;
    loaded = true;
  });

  async function save() {
    saving = true;
    try {
      const next = await api.invasion.saveConfig(guildId, {
        channel_type: channelType,
        channel_id: channelId || null,
        active_tag_id: channelType === 'thread' ? activeTagId || null : null,
        player_levelling_mode: config.player_levelling_mode,
        player_level_roles: config.player_level_roles,
        participant_role_id: participant || null,
        freeze_transactions: freeze,
        sticky_message: sticky,
        alias_threshold: config.alias_threshold,
        punish_chance: config.punish_chance,
      });
      onSaved(next);
      toast(
        'success',
        'Settings saved',
        channelType === 'thread' ? 'New threads with the active tag become rounds.' : 'Rounds are held in the chosen channel.',
      );
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }
</script>

<Card>
  <SectionTitle icon={Server} title="General" />

  <div class="mt-4">
    <SettingRow title="Channel type" variant="caption">
      {#snippet hintSnippet()}
        Thread type turns tagged threads in a forum into rounds. Channel type holds one round at a time in a single channel.
      {/snippet}
      <div class="sm:flex sm:justify-end">
        <SegmentedControl
          bind:value={channelType}
          label="Invasion channel type"
          options={[
            { id: 'thread', label: 'Threads', icon: Hash },
            { id: 'channel', label: 'Channel', icon: MessagesSquare },
          ]}
        />
      </div>
    </SettingRow>
    {#if channelType === 'thread'}
      <SettingRow title="Invasion forum" hint="Threads in this forum become rounds when they carry the active tag." variant="caption">
        <ChannelPicker {channels} types={[15]} bind:value={channelId} none="Pick a forum" label="Invasion forum" disabled={!isAdmin} />
      </SettingRow>
      <SettingRow title="Active tag" hint="Only threads with this forum tag are counted as rounds. Pick the forum first." variant="caption">
        <Combobox
          bind:value={activeTagId}
          options={tagOptions}
          label="Active tag"
          placeholder="Search tags..."
          disabled={!isAdmin || !channelId || !forumTags.length}
        />
      </SettingRow>
    {:else}
      <SettingRow title="Invasion channel" hint="Rounds are held here, one at a time." variant="caption">
        <ChannelPicker
          {channels}
          types={[0, 5]}
          bind:value={channelId}
          none="Pick a channel"
          label="Invasion channel"
          disabled={!isAdmin}
        />
      </SettingRow>
    {/if}
    <SettingRow
      title="Participant role"
      hint="Given to a member who registers for an invasion round. Needs Manage Roles."
      variant="caption"
    >
      <RoleSelect {roles} bind:value={participant} none="No role" label="Participant role" manageable disabled={!isAdmin} />
    </SettingRow>
    <SettingRow
      title="Freeze all transactions"
      hint="Stops every coin and item change: shop purchases, battle rewards and the rest. Turning it on pauses the economy without losing anything, and refuses registration while starting coins are above 0."
      variant="caption"
    >
      <div class="sm:flex sm:justify-end">
        <Toggle on={freeze} disabled={!isAdmin} label="Freeze all transactions" onclick={() => (freeze = !freeze)} />
      </div>
    </SettingRow>
    <SettingRow
      title="Sticky raid banner"
      hint="Keeps a banner in the channel of a running raid with Team Up, How to Play, Shop and Inventory. After three quiet minutes it is replaced with a fresh copy at the bottom, so it never buries the fight."
      variant="caption"
    >
      <div class="sm:flex sm:justify-end">
        <Toggle on={sticky} disabled={!isAdmin} label="Sticky raid banner" onclick={() => (sticky = !sticky)} />
      </div>
    </SettingRow>
  </div>

  <div class="mt-5 flex justify-end border-t border-zinc-800/40 pt-4">
    <SaveButton {saving} disabled={!isAdmin || !dirty} onclick={save} />
  </div>
</Card>
