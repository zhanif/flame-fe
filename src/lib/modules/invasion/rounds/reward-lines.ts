import type { InvasionRewardMetadata } from '$lib/api/endpoints';

/** One line of a settled payout's breakdown, in the order the server built it. */
export interface RewardLine {
  label: string;
  amount: number;
  kind: 'gain' | 'penalty' | 'cap';
}

/** The fixed part of a performance payout; kept in step with the server's PERFORMANCE_REWARD.BASE. */
const PERFORMANCE_BASE = 20_000;

/** Rebuilds the breakdown the server stored, so the dashboard explains a payout the same way Discord does. */
export function rewardLines(meta: InvasionRewardMetadata): RewardLine[] {
  const lines: RewardLine[] = [];
  const whole = (value: number) => Math.floor(Math.abs(value));

  if (meta.performance_points !== undefined) {
    lines.push({ label: 'Base reward', amount: PERFORMANCE_BASE, kind: 'gain' });
    lines.push({
      label: `Performance (${meta.performance_points.toFixed(2)} pts, ${meta.performance_actions ?? 0} actions)`,
      amount: whole(meta.performance_span ?? 0),
      kind: 'gain',
    });
  } else if (meta.gear_breakdown) {
    const { gear1, gear2, gear3 } = meta.gear_breakdown;
    if (gear1 > 0) lines.push({ label: 'Damage band 0–100 (30x)', amount: whole(gear1), kind: 'gain' });
    if (gear2 > 0) lines.push({ label: 'Damage band 100–500 (5x)', amount: whole(gear2), kind: 'gain' });
    if (gear3 > 0) lines.push({ label: 'Damage band 500+ (0.025x)', amount: whole(gear3), kind: 'gain' });
  } else if (meta.base_calc) {
    lines.push({
      label: meta.reward_type === 'mission' ? `Mission reward${meta.mission_rank ? ` (${meta.mission_rank})` : ''}` : 'Base reward',
      amount: whole(meta.base_calc),
      kind: 'gain',
    });
  }

  if (meta.mvp_bonus) {
    lines.push({
      label: `MVP bonus (1.35x${meta.mvp_split ? `, shared by ${meta.mvp_split}` : ''})`,
      amount: whole(meta.mvp_bonus),
      kind: 'gain',
    });
  }
  if (meta.failure_penalty) {
    lines.push({ label: 'Defeat penalty (0.75x)', amount: whole(meta.failure_penalty), kind: 'penalty' });
  }
  if (meta.tardiness_cut) {
    lines.push({
      label: `Tardiness (${meta.penalty_percent ?? 0}% / ${meta.tardiness_days ?? 0} day late)`,
      amount: whole(meta.tardiness_cut),
      kind: 'penalty',
    });
  }
  if (meta.last_hit_bonus) {
    lines.push({ label: 'Last hit bonus', amount: whole(meta.last_hit_bonus), kind: 'gain' });
  }
  if (meta.capped) {
    const scope = meta.cap_scope === 'max' ? 'the maximum payout' : `the ${meta.rank_name ?? 'rank'} cap`;
    lines.push({
      label: `Capped by ${scope} (was ${whole(meta.original_total ?? 0)})`,
      amount: whole(meta.cap_amount ?? 0),
      kind: 'cap',
    });
  }

  return lines;
}

/** The short tags that tell the payout's story at a glance, beside its total. */
export function rewardMarks(meta: InvasionRewardMetadata): string[] {
  const marks: string[] = [];
  if (meta.mvp_bonus) marks.push('MVP');
  if (meta.last_hit_bonus) marks.push('Last hit');
  if (meta.tardiness_days) marks.push('Late');
  if (meta.capped) marks.push(meta.cap_scope === 'max' ? 'Max payout' : 'Rank capped');
  return marks;
}
