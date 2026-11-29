<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import { Upload } from '@lucide/svelte';

  type PickedAttachment = { file: File; dataUrl: string };

  // One image picked for an upload: drop it or choose it, see it, then apply. The caller owns what
  // happens next (sending it, storing it), so the modal stays generic and is reused wherever a file is
  // uploaded. `busy` and `error` let the caller keep it open while the request runs and report a refusal.
  let {
    show,
    title = 'Upload an image',
    hint = 'PNG, JPG or GIF, at most 256 KB.',
    accept = 'image/png,image/jpeg,image/gif',
    maxBytes = 256 * 1024,
    busy = false,
    error = null,
    confirmLabel = 'Apply',
    busyLabel = 'Applying…',
    onApply,
    onClose,
  }: {
    show: boolean;
    title?: string;
    hint?: string;
    accept?: string;
    maxBytes?: number;
    busy?: boolean;
    error?: string | null;
    confirmLabel?: string;
    busyLabel?: string;
    onApply: (attachment: PickedAttachment) => void | Promise<unknown>;
    onClose: () => void;
  } = $props();

  let input = $state<HTMLInputElement | null>(null);
  let picked = $state<PickedAttachment | null>(null);
  let dragging = $state(false);
  let localError = $state<string | null>(null);

  const size = $derived(picked ? `${Math.max(1, Math.round(picked.file.size / 1024))} KB` : '');

  // A fresh open always starts empty, so a previous pick or refusal does not carry over.
  $effect(() => {
    if (show) {
      picked = null;
      dragging = false;
      localError = null;
    }
  });

  function read(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    localError = null;
    const types = accept.split(',').map(type => type.trim());
    if (!types.includes(file.type)) {
      localError = `Choose a ${types.map(type => type.split('/')[1].toUpperCase()).join(', ')} image.`;
      return;
    }
    if (file.size > maxBytes) {
      localError = `The image is at most ${Math.round(maxBytes / 1024)} KB.`;
      return;
    }
    picked = { file, dataUrl: await read(file) };
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    dragging = false;
    if (!busy) void choose(event.dataTransfer?.files?.[0]);
  }

  function pick(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    void choose(target.files?.[0]);
    target.value = '';
  }
</script>

<Modal {show} onClose={() => !busy && onClose()}>
  <h3 class="font-display text-base font-bold text-zinc-100">{title}</h3>
  <p class="mt-1 text-xs text-zinc-400">{hint}</p>

  <input bind:this={input} type="file" {accept} class="hidden" aria-hidden="true" tabindex="-1" onchange={pick} />

  {#if picked}
    <div class="mt-4 rounded-xl bg-zinc-950/60 p-3 ring-1 ring-zinc-700/60">
      <div class="flex max-h-48 items-center justify-center overflow-hidden rounded-lg bg-zinc-950/40">
        <img src={picked.dataUrl} alt="Preview" class="max-h-48 max-w-full object-contain" />
      </div>
      <div class="mt-2 flex items-center justify-between gap-3 text-[11px] text-zinc-500">
        <span class="truncate">{picked.file.name}</span>
        <span class="shrink-0">{size}</span>
      </div>
      <div class="mt-2 flex justify-end">
        <Button variant="ghost" size="sm" onclick={() => (picked = null)} disabled={busy}>Choose another</Button>
      </div>
    </div>
  {:else}
    <button
      type="button"
      class="mt-4 flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-xs transition {dragging
        ? 'border-orange-500/60 bg-orange-500/10 text-orange-300'
        : 'border-zinc-700 text-zinc-400 hover:border-zinc-600'}"
      disabled={busy}
      onclick={() => input?.click()}
      ondragover={event => {
        event.preventDefault();
        dragging = true;
      }}
      ondragleave={() => (dragging = false)}
      ondrop={drop}
    >
      <Upload class="h-5 w-5" />
      <span>Drop an image here, or click to choose one</span>
    </button>
  {/if}

  {#if localError || error}
    <p class="mt-2 text-xs text-red-400">{localError ?? error}</p>
  {/if}

  <div class="mt-5 flex justify-end gap-2">
    <Button variant="ghost" onclick={onClose} disabled={busy}>Cancel</Button>
    <Button variant="primary" onclick={() => picked && onApply(picked)} disabled={!picked || busy}>
      {busy ? busyLabel : confirmLabel}
    </Button>
  </div>
</Modal>
