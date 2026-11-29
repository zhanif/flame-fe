<script lang="ts">
  // One emoji as a definition stores it: the Discord one when it is set, otherwise the plain character,
  // the same way the bot picks it. A Discord emoji (`<:name:id>` or `<a:name:id>`) is drawn from the CDN,
  // anything else is printed as text. Renders nothing when neither is set.
  let {
    emoji,
    size = 'h-4 w-4',
  }: {
    emoji?: { raw: string | null; discord: string | null } | null;
    size?: string;
  } = $props();

  const value = $derived(emoji?.discord || emoji?.raw || '');
  const custom = $derived.by(() => {
    const match = /^<(a?):(\w+):(\d+)>$/.exec(value.trim());
    if (!match) return null;
    return { name: match[2], src: `https://cdn.discordapp.com/emojis/${match[3]}.${match[1] ? 'gif' : 'png'}` };
  });
</script>

{#if custom}
  <img
    src={custom.src}
    alt=":{custom.name}:"
    title=":{custom.name}:"
    class="inline-block {size} shrink-0 object-contain align-middle"
    draggable="false"
  />
{:else if value}
  <span>{value}</span>
{/if}
