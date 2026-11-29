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
  import { Swords } from '@lucide/svelte';
  import { untrack } from 'svelte';

  // How strict a round's channel is: a message that names no item is ordinary chat unless the guild gives
  // it a chance of costing the sender a free hit from the other team.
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
  let punishChance = $state(untrack(() => String(config.punish_chance)));

  const dirty = $derived(chance() !== config.punish_chance);

  function chance(): number {
    return Math.min(100, Number(punishChance) || 0);
  }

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
        freeze_transactions: config.freeze_transactions,
        starting_coins: config.starting_coins,
        alias_threshold: config.alias_threshold,
        punish_chance: chance(),
      });
      punishChance = String(next.punish_chance);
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
  <SectionTitle icon={Swords} title="Combat" />

  <div class="mt-4">
    <SettingRow
      title="Punishment chance"
      hint="Percent chance that a message in a round's channel which does not name an item costs the sender a free hit from the other team. 0 makes such a message ordinary chat; 100 punishes every one."
      variant="caption"
    >
      <div class="sm:flex sm:justify-end">
        <div class="w-40">
          <Input
            bind:value={punishChance}
            inputmode="numeric"
            maxlength={3}
            placeholder="40"
            oninput={restrictTo(onlyDigits, value => (punishChance = value))}
            aria-label="Punishment chance"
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
