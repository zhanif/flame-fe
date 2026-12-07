<script lang="ts">
  import Card from '$lib/components/Card.svelte';
  import Input from '$lib/components/Input.svelte';
  import SaveButton from '$lib/components/SaveButton.svelte';
  import SectionTitle from '$lib/components/SectionTitle.svelte';
  import SettingRow from '$lib/components/SettingRow.svelte';
  import { api } from '$lib/api/endpoints';
  import type { InvasionConfig } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import { onlyDigits, restrictTo } from '$lib/utils/number-input';
  import { Coins } from '@lucide/svelte';
  import { untrack } from 'svelte';

  // What a member owns the moment they register: the coins they are handed. Owned items are the starter
  // items in the item catalog, not a setting; system players own nothing at the start.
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

  let saving = $state(false);
  let startingCoins = $state(untrack(() => String(config.starting_coins)));
  let maxRelics = $state(untrack(() => String(config.player_max_relics)));

  const dirty = $derived((Number(startingCoins) || 0) !== config.starting_coins || (Number(maxRelics) || 0) !== config.player_max_relics);

  async function save() {
    saving = true;
    try {
      const next = await api.invasion.saveConfig(guildId, {
        channel_type: config.channel_type,
        channel_id: config.channel_id,
        active_tag_id: config.active_tag_id,
        player_levelling_mode: config.player_levelling_mode,
        player_level_roles: config.player_level_roles,
        participant_role_id: config.participant_role_id,
        freeze_shop: config.freeze_shop,
        starting_coins: Number(startingCoins) || 0,
        player_max_relics: Number(maxRelics) || 1,
        alias_threshold: config.alias_threshold,
        punish_chance: config.punish_chance,
      });
      onSaved(next);
      toast('success', 'Settings saved');
    } catch (e: any) {
      toast('error', e.message);
    } finally {
      saving = false;
    }
  }
</script>

<Card>
  <SectionTitle icon={Coins} title="Ownership" />

  <div class="mt-4">
    <SettingRow
      title="Starting coins"
      hint="What a member owns when they register: the coins they are handed at that moment. It is written to their transaction history, and a system player starts with none."
      variant="caption"
    >
      <div class="sm:flex sm:justify-end">
        <div class="w-40">
          <Input
            bind:value={startingCoins}
            inputmode="numeric"
            maxlength={10}
            placeholder="25000"
            oninput={restrictTo(onlyDigits, value => (startingCoins = value))}
            aria-label="Starting coins"
            disabled={!isAdmin}
          />
        </div>
      </div>
    </SettingRow>
  </div>

  <div class="mt-4 border-t border-zinc-800/30 pt-4">
    <SettingRow
      title="Maximum relics"
      hint="How many relics a member may hold at once. Buying another in the shop replaces the one they wear, and lowering the limit never takes away a relic they already hold."
      variant="caption"
    >
      <div class="sm:flex sm:justify-end">
        <div class="w-40">
          <Input
            bind:value={maxRelics}
            inputmode="numeric"
            maxlength={3}
            placeholder="1"
            oninput={restrictTo(onlyDigits, value => (maxRelics = value))}
            aria-label="Maximum relics"
            disabled={!isAdmin}
          />
        </div>
      </div>
    </SettingRow>
  </div>

  <div class="mt-5 flex justify-end border-t border-zinc-800/40 pt-4">
    <SaveButton {saving} disabled={!isAdmin || !dirty} onclick={save} />
  </div>
</Card>
