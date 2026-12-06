<script lang="ts">
  import type { InvasionTournament } from '$lib/api/endpoints';
  import { toast } from '$lib/stores/toast.svelte';
  import {
    HEADER_H,
    MATCH_H,
    MATCH_W,
    MARGIN,
    layoutBracket,
    type BracketLayout,
    type BracketLineTone,
    type BracketMatchView,
    type BracketPlayerState,
    type BracketPlayerView,
  } from '$lib/modules/invasion/tournament/bracket-layout';

  // The whole bracket on one canvas, in the same flat dark language as a bingo board. A duel that already exists
  // shows its fighters; a stage the event has not reached yet stays TBD.
  let { tournament, class: className = '' }: { tournament: InvasionTournament; class?: string } = $props();

  const SCALE = 2;
  const FONT = '"Poppins", "Segoe UI", "Noto Sans", "DejaVu Sans", sans-serif';

  const BACKGROUND = '#24262B';
  const TILE = '#2E3036';
  const TILE_EMPTY = '#26282E';
  const TEXT = '#ECEDF0';
  const TEXT_DIM = '#7C818B';
  const WINNER_BG = '#16352B';
  const WINNER_TEXT = '#6EE7B7';
  const CHAMPION_BG = '#3A2D10';
  const CHAMPION_TEXT = '#F6C453';
  const BLUE = '#3B82F6';
  const GOLD = '#F0B429';

  const DAMAGE: Record<BracketPlayerState, string> = {
    idle: '#8B9099',
    loser: '#636872',
    winner: '#4ADE80',
    champion: GOLD,
  };
  const LINE: Record<BracketLineTone, string> = {
    idle: 'rgba(255, 255, 255, 0.20)',
    active: 'rgba(110, 231, 183, 0.60)',
    champion: GOLD,
  };
  const AVATAR_TONES: [fill: string, text: string][] = [
    ['#1E2A44', '#7DD3FC'],
    ['#31203A', '#C4B5FD'],
    ['#3A2A16', '#F0B429'],
    ['#133026', '#6EE7B7'],
  ];

  let canvas: HTMLCanvasElement;
  let renderVersion = 0;
  let fontsReady: Promise<void> | null = null;

  const layout = $derived(layoutBracket(tournament));

  $effect(() => {
    const current = layout;
    const version = ++renderVersion;
    void paint(current, version);
  });

  // Avatars come from Discord's CDN, which answers with CORS headers; an image that refuses is skipped and the
  // fighter keeps a toned tile, because an unreadable pixel would taint the canvas and block the export.
  const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

  function imageFor(url: string): Promise<HTMLImageElement | null> {
    const cached = imageCache.get(url);
    if (cached) return cached;
    const pending = new Promise<HTMLImageElement | null>(resolve => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = url;
    });
    imageCache.set(url, pending);
    return pending;
  }

  function hash(id: string) {
    return [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  }

  function initials(name: string) {
    return (
      name
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 2)
        .toUpperCase() || '?'
    );
  }

  function compact(value: number) {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
    if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return String(value);
  }

  function clip(ctx: CanvasRenderingContext2D, value: string, max: number) {
    if (ctx.measureText(value).width <= max) return value;
    let text = value;
    while (text.length > 1 && ctx.measureText(`${text}…`).width > max) text = text.slice(0, -1);
    return `${text}…`;
  }

  function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number) {
    const inner = outer * 0.45;
    ctx.beginPath();
    for (let point = 0; point < 10; point++) {
      const radius = point % 2 === 0 ? outer : inner;
      const angle = -Math.PI / 2 + (point * Math.PI) / 5;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawHeader(ctx: CanvasRenderingContext2D, l: BracketLayout) {
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = '#F5F6F8';
    ctx.fillText(l.label.toUpperCase(), MARGIN, HEADER_H / 2 + 1);

    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(MARGIN, HEADER_H / 2 + 8);
    ctx.lineTo(MARGIN + 22, HEADER_H / 2 + 8);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.font = `500 10px ${FONT}`;
    ctx.fillStyle = '#8B9099';
    ctx.fillText(l.caption, l.width - MARGIN, HEADER_H / 2 + 1);
  }

  function drawLines(ctx: CanvasRenderingContext2D, lines: BracketLayout['lines'], tone: BracketLineTone) {
    const matching = lines.filter(line => line.tone === tone);
    if (!matching.length) return;
    ctx.strokeStyle = LINE[tone];
    ctx.lineWidth = tone === 'idle' ? 1.4 : 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const line of matching) {
      ctx.beginPath();
      line.points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  }

  function drawAvatar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    player: BracketPlayerView,
    image: HTMLImageElement | null,
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    if (image) {
      ctx.clip();
      const ratio = image.width / image.height || 1;
      const width = ratio >= 1 ? radius * 2 * ratio : radius * 2;
      const height = ratio >= 1 ? radius * 2 : (radius * 2) / ratio;
      ctx.drawImage(image, cx - width / 2, cy - height / 2, width, height);
    } else {
      const [fill, text] = AVATAR_TONES[hash(player.id) % AVATAR_TONES.length];
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.fillStyle = text;
      ctx.font = `700 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials(player.name), cx, cy + 0.5);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function drawRow(
    ctx: CanvasRenderingContext2D,
    match: BracketMatchView,
    index: number,
    player: BracketPlayerView | null,
    image: HTMLImageElement | null,
  ) {
    const center = match.y + (index * MATCH_H) / 2 + MATCH_H / 4;
    const avatarX = match.x + 26;

    if (!player) {
      ctx.beginPath();
      ctx.arc(avatarX, center, 11, 0, Math.PI * 2);
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = '#3E414A';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#6B707A';
      ctx.fillText('TBD', match.x + 44, center + 0.5);
      return;
    }

    drawAvatar(ctx, avatarX, center, 11, player, image);

    const winner = player.state === 'winner' || player.state === 'champion';
    const nameColor =
      player.state === 'champion' ? CHAMPION_TEXT : player.state === 'winner' ? WINNER_TEXT : player.state === 'loser' ? TEXT_DIM : TEXT;

    let rightEdge = match.x + MATCH_W - 12;
    if (player.state === 'champion') {
      ctx.fillStyle = GOLD;
      star(ctx, rightEdge - 6, center, 6);
      rightEdge -= 20;
    } else if (player.damage > 0) {
      ctx.font = `500 10px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = DAMAGE[player.state];
      const label = compact(player.damage);
      ctx.fillText(label, rightEdge, center + 0.5);
      rightEdge -= ctx.measureText(label).width + 10;
    }

    ctx.font = `${winner ? 700 : 600} 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = nameColor;
    ctx.fillText(clip(ctx, player.name, rightEdge - (match.x + 44)), match.x + 44, center + 0.5);
  }

  function drawCard(ctx: CanvasRenderingContext2D, match: BracketMatchView, images: Map<string, HTMLImageElement | null>) {
    const filled = match.players.filter(Boolean) as BracketPlayerView[];
    const champion = filled.some(player => player.state === 'champion');

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(match.x, match.y, MATCH_W, MATCH_H, 12);
    ctx.clip();

    for (const index of [0, 1]) {
      const state = match.players[index]?.state;
      ctx.fillStyle = state === 'champion' ? CHAMPION_BG : state === 'winner' ? WINNER_BG : filled.length ? TILE : TILE_EMPTY;
      ctx.fillRect(match.x, match.y + (index * MATCH_H) / 2, MATCH_W, MATCH_H / 2);
    }

    ctx.beginPath();
    ctx.moveTo(match.x, match.y + MATCH_H / 2);
    ctx.lineTo(match.x + MATCH_W, match.y + MATCH_H / 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(match.x - 1, match.y - 1, MATCH_W + 2, MATCH_H + 2, 13);
    if (match.last && champion) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
    }
    ctx.stroke();

    for (const index of [0, 1]) {
      const player = match.players[index] ?? null;
      const image = player?.avatarUrl ? (images.get(player.avatarUrl) ?? null) : null;
      drawRow(ctx, match, index, player, image);
    }
  }

  async function paint(l: BracketLayout, version: number) {
    if (!canvas) return;

    const urls = new Set<string>();
    for (const match of l.matches) {
      for (const player of match.players) if (player?.avatarUrl) urls.add(player.avatarUrl);
    }

    fontsReady ??= (async () => {
      await Promise.allSettled([
        document.fonts.load('500 24px Poppins'),
        document.fonts.load('600 24px Poppins'),
        document.fonts.load('700 24px Poppins'),
      ]);
      await document.fonts.ready;
    })();
    const [images] = await Promise.all([Promise.all([...urls].map(url => imageFor(url))), fontsReady]);
    if (version !== renderVersion || !canvas) return;

    canvas.width = Math.round(l.width * SCALE);
    canvas.height = Math.round(l.height * SCALE);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, l.width, l.height);

    const byUrl = new Map<string, HTMLImageElement | null>();
    [...urls].forEach((url, index) => byUrl.set(url, images[index]));

    drawHeader(ctx, l);
    drawLines(ctx, l.lines, 'idle');
    drawLines(ctx, l.lines, 'active');
    drawLines(ctx, l.lines, 'champion');
    for (const match of l.matches) drawCard(ctx, match, byUrl);
  }

  /** Saves the bracket as the PNG the dashboard shows, ready to be shared in a Discord message. */
  export async function download() {
    const l = layout;
    const version = ++renderVersion;
    await paint(l, version);
    const blob = await new Promise<Blob | null>(resolve => {
      try {
        canvas.toBlob(resolve, 'image/png');
      } catch {
        resolve(null);
      }
    });
    if (!blob) {
      toast('error', 'Could not export the bracket');
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `bracket-${tournament.id.slice(0, 8)}-${l.stage.replace(/_/g, '-')}.png`;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    toast('success', 'Bracket saved', 'The tournament bracket was downloaded as a PNG.');
  }
</script>

<canvas
  bind:this={canvas}
  aria-label="Tournament bracket"
  style="max-width:{layout.width}px"
  class="block h-auto w-full rounded-2xl {className}"
></canvas>
