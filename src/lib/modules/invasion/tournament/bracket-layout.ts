import type { InvasionTournament, InvasionTournamentRound, InvasionTournamentStage } from '$lib/api/endpoints';

// The whole event on one sheet, left to right: the round of 16 feeds the quarterfinals, then the semifinals and the
// final, all growing out of a single wing. A card holds both fighters of a duel; the last card is the champion's.
export const MATCH_W = 224;
export const MATCH_H = 68;
export const COL_GAP = 64;
export const MARGIN = 24;
export const HEADER_H = 54;

const GAP_DUEL = 18;
const GAP_PAIR = 34;
const MIN_WIDTH = 360;

const STAGES: InvasionTournamentStage[] = ['round_of_16', 'quarterfinals', 'semifinals', 'final'];
const MATCHES_PER_STAGE: Record<InvasionTournamentStage, number> = {
  round_of_16: 8,
  quarterfinals: 4,
  semifinals: 2,
  final: 1,
};

export type BracketPlayerState = 'idle' | 'winner' | 'loser' | 'champion';
export type BracketLineTone = 'idle' | 'active' | 'champion';

export interface BracketPlayerView {
  id: string;
  name: string;
  avatarUrl: string | null;
  damage: number;
  state: BracketPlayerState;
}

export interface BracketMatchView {
  key: string;
  x: number;
  y: number;
  last: boolean;
  players: (BracketPlayerView | null)[];
}

export interface BracketLineView {
  points: [x: number, y: number][];
  tone: BracketLineTone;
}

export interface BracketLayout {
  width: number;
  height: number;
  stage: InvasionTournamentStage;
  label: string;
  caption: string;
  matches: BracketMatchView[];
  lines: BracketLineView[];
}

/** The event as one left-to-right tree: the round of 16 feeds the quarterfinals, then the semifinals and the final. */
export function layoutBracket(tournament: InvasionTournament): BracketLayout {
  const startDepth = Math.max(0, STAGES.indexOf(tournament.start_stage));
  const stages = STAGES.slice(startDepth);

  const byStage = new Map<InvasionTournamentStage, InvasionTournamentRound[]>();
  for (const round of tournament.rounds) {
    const rounds = byStage.get(round.stage) ?? [];
    rounds.push(round);
    byStage.set(round.stage, rounds);
  }
  for (const rounds of byStage.values()) rounds.sort((a, b) => a.number - b.number);

  // A later round is paired from the winners of two earlier ones, in their order: the first fighter always comes from
  // the higher duel, so a card reads the same way down every round.
  const orderedPlayers = (round: InvasionTournamentRound): InvasionTournamentRound['players'] => {
    const depth = STAGES.indexOf(round.stage);
    if (depth <= startDepth) return round.players;
    const previous = byStage.get(STAGES[depth - 1]) ?? [];
    const siblings = byStage.get(round.stage) ?? [];
    const index = siblings.findIndex(entry => entry.id === round.id);
    const firstId = index >= 0 ? (previous[index * 2]?.winner_player_id ?? null) : null;
    const first = firstId ? round.players.find(player => player.player_id === firstId) : undefined;
    if (!first) return round.players;
    return [first, ...round.players.filter(player => player !== first)];
  };

  const finalRound = byStage.get('final')?.[0] ?? null;
  const championId = tournament.winner_player_id ?? finalRound?.winner_player_id ?? null;

  const fighterInfo = new Map<string, { name: string; avatarUrl: string | null }>();
  for (const round of tournament.rounds) {
    for (const player of round.players) {
      if (!fighterInfo.has(player.player_id)) {
        fighterInfo.set(player.player_id, { name: player.name, avatarUrl: player.avatar_url });
      }
    }
  }

  // A duel that has not been opened yet already takes the winners that advanced to it; the other slot stays TBD.
  const advanced = (depth: number, index: number): (BracketPlayerView | null)[] => {
    if (depth === 0) return [null, null];
    const previous = byStage.get(stages[depth - 1]) ?? [];
    return [index * 2, index * 2 + 1].map(child => {
      const id = previous[child]?.winner_player_id ?? null;
      if (!id) return null;
      const info = fighterInfo.get(id);
      return {
        id,
        name: info?.name ?? 'Unknown',
        avatarUrl: info?.avatarUrl ?? null,
        damage: 0,
        state: 'idle',
      } satisfies BracketPlayerView;
    });
  };

  const firstCount = MATCHES_PER_STAGE[stages[0]];
  // The two duels of a pair sit closer than two neighbouring pairs, so the elbows of a pair read as one join.
  const gapsBefore = (index: number) => {
    let total = 0;
    for (let j = 0; j < index; j++) total += j % 2 === 1 ? GAP_PAIR : GAP_DUEL;
    return total;
  };

  const centerY: number[][] = [];
  for (let depth = 0; depth < stages.length; depth++) {
    const count = MATCHES_PER_STAGE[stages[depth]];
    const row: number[] = [];
    for (let index = 0; index < count; index++) {
      row.push(
        depth === 0
          ? HEADER_H + index * MATCH_H + gapsBefore(index) + MATCH_H / 2
          : (centerY[depth - 1][index * 2] + centerY[depth - 1][index * 2 + 1]) / 2,
      );
    }
    centerY.push(row);
  }

  const width = Math.max(MARGIN * 2 + stages.length * MATCH_W + (stages.length - 1) * COL_GAP, MIN_WIDTH);
  const height = HEADER_H + firstCount * MATCH_H + gapsBefore(firstCount) + MARGIN;

  const matches: BracketMatchView[] = [];
  const winners: (string | null)[][] = [];

  for (let depth = 0; depth < stages.length; depth++) {
    const current = stages[depth];
    const rounds = byStage.get(current) ?? [];
    const x = MARGIN + depth * (MATCH_W + COL_GAP);
    const columnWinners: (string | null)[] = [];

    for (let index = 0; index < MATCHES_PER_STAGE[current]; index++) {
      const round = rounds[index] ?? null;
      const winnerId = round?.winner_player_id ?? null;
      columnWinners.push(winnerId);

      const players: (BracketPlayerView | null)[] = round
        ? orderedPlayers(round)
            .slice(0, 2)
            .map(player => {
              const isWinner = Boolean(winnerId) && winnerId === player.player_id;
              const state: BracketPlayerState = !winnerId
                ? 'idle'
                : isWinner
                  ? current === 'final' && championId === player.player_id
                    ? 'champion'
                    : 'winner'
                  : 'loser';
              return {
                id: player.player_id,
                name: player.name,
                avatarUrl: player.avatar_url,
                damage: player.damage_dealt,
                state,
              } satisfies BracketPlayerView;
            })
        : advanced(depth, index);

      matches.push({
        key: `${current}:${index}`,
        x,
        y: centerY[depth][index] - MATCH_H / 2,
        last: depth === stages.length - 1,
        players,
      });
    }

    winners.push(columnWinners);
  }

  // Only the champion's own duels carry the gold: every other line stays neutral, so the eye follows one path.
  const golden = new Set<string>();
  let carrier = winners.length ? winners[winners.length - 1].indexOf(championId ?? '') : -1;
  for (let depth = stages.length - 1; depth > 0 && carrier >= 0; depth--) {
    const left = carrier * 2;
    const child = winners[depth - 1][left] === championId ? left : winners[depth - 1][left + 1] === championId ? left + 1 : -1;
    if (child < 0) break;
    golden.add(`${depth - 1}:${child}`);
    carrier = child;
  }

  const lines: BracketLineView[] = [];
  for (let depth = 1; depth < stages.length; depth++) {
    const childX = MARGIN + (depth - 1) * (MATCH_W + COL_GAP) + MATCH_W;
    const parentX = MARGIN + depth * (MATCH_W + COL_GAP);
    const joinX = childX + COL_GAP / 2;

    for (let index = 0; index < MATCHES_PER_STAGE[stages[depth - 1]]; index++) {
      const childCenter = centerY[depth - 1][index];
      const parentCenter = centerY[depth][Math.floor(index / 2)];
      const winnerId = winners[depth - 1][index];
      const tone: BracketLineTone = golden.has(`${depth - 1}:${index}`) ? 'champion' : winnerId ? 'active' : 'idle';
      lines.push({
        tone,
        points: [
          [childX, childCenter],
          [joinX, childCenter],
          [joinX, parentCenter],
          [parentX, parentCenter],
        ],
      });
    }
  }

  const decided = tournament.rounds.filter(round => round.winner_player_id).length;
  const expected = stages.reduce((total, current) => total + MATCHES_PER_STAGE[current], 0);
  const caption = championId ? 'Champion decided' : `${decided} of ${expected} decided`;

  return { width, height, stage: tournament.stage, label: 'Tournament bracket', caption, matches, lines };
}
