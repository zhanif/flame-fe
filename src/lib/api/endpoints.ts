import { apiCall } from './client';

export type Access = 'everyone' | 'moderator' | 'admin';

export interface BotInfo {
  name: string | null;
  avatar_url: string | null;
  invite_url: string;
}

/** How the bot looks in one server: its nickname, avatar and background there, and the ones it has everywhere else. */
export interface BotProfile {
  /** Setting the bot's own avatar and background in a server is a premium feature; the nickname is not. */
  premium: boolean;
  /** What members see: the server nickname when set, else the bot's own name. */
  name: string;
  nickname: string | null;
  avatar_url: string;
  has_guild_avatar: boolean;
  /** The background behind the bot on its profile in this server, or null when it has none. */
  background_url: string | null;
  has_guild_background: boolean;
  global_name: string;
  global_avatar_url: string;
}

export interface Me {
  user_id: string;
  username: string;
  avatar_url: string | null;
}

export interface UserGuild {
  id: string;
  name: string;
  icon_url: string | null;
  member_count: number | null;
  bot_present: boolean;
  access: Access;
  /** The permanent flag or an unexpired `premium_until` makes a server premium. */
  premium: boolean;
  premium_until: string | null;
}

export type ModuleSection = 'management' | 'utilities';

export interface ModuleEntry {
  id: string;
  name: string;
  description: string;
  section: ModuleSection;
  installed: boolean;
  /** Installed and turned on. A turned-off module keeps its data but does nothing. */
  enabled: boolean;
  commands: { name: string; kind: 'slash' | 'message' }[];
}

export type SlashState = 'live' | 'missing' | 'stale';

/** One part of what a slash command takes: a subcommand group, a subcommand, or an option (a parameter). */
export interface SlashOption {
  kind: 'group' | 'subcommand' | 'option';
  name: string;
  description: string;
  /** What an option holds (`text`, `number`, `member`...); empty for a group or a subcommand. */
  type: string;
  required: boolean;
  choices: string[];
  options: SlashOption[];
}

export interface SlashCommand {
  name: string;
  description: string;
  options: SlashOption[];
  /** `slash` is typed as /name, `message` lives in a message's right-click menu. */
  kind: 'slash' | 'message' | 'user';
  module_id: string | null;
  state: SlashState;
}

export interface GuildSettings {
  language: string;
  timezone: string;
  /** What a text command starts with, e.g. `f!` in `f!ping`. */
  prefix: string;
  admin_role_ids: string[];
  moderator_role_ids: string[];
}

export interface DiscordRole {
  id: string;
  name: string;
  color: string;
  /** Tier the role grants by its Discord permissions alone. */
  access: 'everyone' | 'moderator' | 'admin';
  /** Why the bot cannot grant or take this role (above its role, managed...), or null. */
  problem: string | null;
}

export interface DiscordChannel {
  id: string;
  name: string;
  type: number;
  /** For a thread: the channel it lives in. */
  parent_name: string | null;
  /** A forum's own tags (id and name); empty for anything else. */
  tags?: { id: string; name: string }[];
  /** Why the bot cannot manage the channel's permissions (View Channel and Manage Roles in it), or null when it can. */
  problem?: string | null;
}

export interface UserProfile {
  id: string;
  name: string | null;
  username: string | null;
  avatar_url: string | null;
  kind: 'user' | 'system';
}

export interface AuditLogEntry {
  id: string;
  actor_id: string;
  actor: UserProfile;
  action: string;
  entity: string | null;
  entity_id: string | null;
  reason: string | null;
  created_at: string;
}

export interface QuoteEntry {
  id: string;
  number: number;
  content: string;
  channel_id: string;
  message_id: string;
  author?: UserProfile;
  creator?: UserProfile;
  published: boolean;
  deleted: boolean;
  deleted_at: string | null;
  delete_reason: string | null;
  deleted_by?: UserProfile;
  message_created_at: string;
  created_at: string;
}

export interface QuoteDeleteResult {
  number: number;
  removed: number;
  failed: number;
}

export interface QuoteSettings {
  publish_channel_id: string | null;
  daily_limit: number;
  /** What stops quotes from working right now (a missing permission). */
  warnings: string[];
}

/** Someone a role rule leaves alone: one user, or everyone who holds one role. */
export type ExceptionScope = 'all' | 'roles' | 'channels';

export interface RoleExemption {
  target_type: 'user' | 'role';
  target_id: string;
  user?: UserProfile;
  /** Anti Tamper's global exceptions: what it applies to (protected roles, protected channels, or both). */
  scope?: ExceptionScope;
}

export interface BoosterRoleFlags {
  assign_on_boost: boolean;
  remove_on_unboost: boolean;
  guard: boolean;
}

export interface BoosterRoleRule extends BoosterRoleFlags {
  role_id: string;
  /** Why the bot cannot manage the role, or null. */
  problem: string | null;
}

export interface BoosterRules {
  /** What stops the module from working right now, e.g. a missing permission. */
  warnings: string[];
  log_channel_id: string | null;
  roles: BoosterRoleRule[];
  exceptions: RoleExemption[];
}

export interface AntiTamperRules {
  warnings: string[];
  report_channel_id: string | null;
  /** The server-wide switches: a kind that is off is not enforced at all. */
  roles_enabled: boolean;
  channels_enabled: boolean;
  /** Each protected role with its own (local) exceptions: who may hold only that role. `enabled` off pauses just this one. */
  roles: { role_id: string; enabled: boolean; problem: string | null; exceptions: RoleExemption[] }[];
  /** Protected channels (their permissions), each with its own (local) exceptions. */
  channels: { channel_id: string; enabled: boolean; problem: string | null; overwrites: number; exceptions: RoleExemption[] }[];
  /** Global exceptions: who is left alone by every protected role and/or channel, as their scope says. */
  exceptions: RoleExemption[];
}

/** One permission overwrite of a channel: who it is for, and the permissions it allows and denies. */
export interface OverwriteDetail {
  id: string;
  type: 'role' | 'member';
  name: string | null;
  color: string | null;
  allow: string[];
  deny: string[];
  user?: UserProfile;
}

export interface ChannelPermissions {
  saved: OverwriteDetail[];
  current: OverwriteDetail[];
  same: boolean;
}

export interface AntiTamperLog {
  id: string;
  kind: 'role' | 'channel';
  result: 'reverted' | 'failed' | 'unverified';
  created_at: string;
  channel_id: string | null;
  role_ids: string[];
  /** The member who held the role (a role log). */
  member?: UserProfile;
  /** Who gave the role, or who changed the channel, when known. */
  by?: UserProfile;
  reason: string | null;
}

/** What can be removed: messages with an image, with a video, with any file, or every message. */
export type AutoremoverKind = 'image' | 'video' | 'file' | 'message';

export interface AutoremoverConfig {
  enabled: boolean;
  ttl_seconds: number;
  target_ids: string[];
  /** A message is removed when it matches any of these. */
  remove_kinds: AutoremoverKind[];
  exclude_mods: boolean;
  exclude_admins: boolean;
  exclude_pinned: boolean;
  /** Why the bot cannot delete in the watched place (a missing permission, a place that is gone). */
  warnings: string[];
  limits: { min_ttl_seconds: number; max_ttl_seconds: number; max_targets: number };
}

export interface AutoremoverItem {
  id: string;
  channel_id: string;
  message_id: string;
  author?: UserProfile;
  /** The file names. */
  summary: string;
  delete_at: string;
  status: 'pending' | 'deleted' | 'failed' | 'cancelled';
  error: string | null;
  processed_at: string | null;
  created_at: string;
}

export interface OcrProviderInfo {
  id: string;
  label: string;
  configured: boolean;
}

export interface OcrDetectionConfig {
  enabled: boolean;
  report_channel_id: string | null;
  threshold: number;
  target_ids: string[];
  warnings: string[];
  provider: OcrProviderInfo;
  limits: { min_threshold: number; max_threshold: number; max_targets: number };
}

export interface OcrTerm {
  term: string;
  is_regex: boolean;
  created_at: string;
}

export interface OcrTerms {
  /** How many terms Flame's default list has (a server gets a copy when it installs the module). */
  default_count: number;
  /** The most terms a server's blocklist can have. */
  terms: OcrTerm[];
}

export interface OcrDetectionItem {
  id: string;
  channel_id: string;
  message_id: string;
  author?: UserProfile;
  attachment_name: string;
  attachment_url: string;
  status: 'pending' | 'safe' | 'flagged' | 'handled' | 'failed';
  matched_terms: string[];
  handled_by?: UserProfile;
  handled_action: 'deleted' | 'ignored' | 'timeout' | null;
  handled_reason: string | null;
  error: string | null;
  created_at: string;
}

export interface RoleColorEntry {
  id: string;
  name: string;
  command_name: string;
  role_id: string;
  max_colors: number;
  description: string | null;
  /** Why the bot cannot change the role, or null. */
  problem: string | null;
  /** The colors the role has now (empty when it has none). */
  current: string[];
}

export interface RoleColors {
  /** Whether the server has Enhanced Role Colors, which more than one color needs. */
  enhanced: boolean;
  colors: RoleColorEntry[];
  warnings: string[];
}

export type RoleColorInput = Pick<RoleColorEntry, 'name' | 'command_name' | 'role_id' | 'max_colors' | 'description'>;

export interface RoleColorChange {
  id: string;
  color_id: string;
  color_name: string;
  user?: UserProfile;
  before: string[];
  after: string[];
  created_at: string;
}

export type FileKind = 'image' | 'video' | 'audio' | 'other';

export interface FileCollectionEntry {
  id: string;
  name: string;
  command_name: string;
  description: string | null;
  file_types: FileKind[];
  entry_style: 'separate' | 'grouped';
  max_files: number;
  max_entries: number | null;
  count_rejected: boolean;
  allow_upvotes: boolean;
  require_reject_reason: boolean;
  show_reject_reason: boolean;
  approve_role_id: string | null;
  reject_role_id: string | null;
  publish_reaction: string | null;
  /** The forum where `panel` opens a thread per round. */
  submission_forum_id: string | null;
  /** Why the bot cannot grant its roles, if it cannot. */
  problems: string[];
}

export interface FileCollections {
  max_collections: number;
  collections: FileCollectionEntry[];
  warnings: string[];
}

export type FileCollectionInput = Omit<FileCollectionEntry, 'id' | 'problems'>;

export interface FileSubmissionGroup {
  collection_id: string;
  collection_name: string;
  tag: string;
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  last_at: string;
}

export interface FileSubmissionRow {
  id: string;
  collection_name: string;
  tag: string;
  user?: UserProfile;
  submitted_by?: UserProfile;
  file_count: number;
  status: 'pending' | 'approved' | 'rejected' | 'deleted';
  reason: string | null;
  upvotes: number | null;
  reviewer?: UserProfile;
  reviewed_at: string | null;
  files: { url: string; name: string; type: string | null }[];
  created_at: string;
  deleted_at: string | null;
}

/** One name and value block of an announcement's embed. */
export interface AnnouncementField {
  name: string;
  value: string;
  inline: boolean;
}

export interface AnnouncementFields {
  /** Plain message text above the embed. */
  content: string | null;
  title: string | null;
  body: string | null;
  color: string | null;
  image_url: string | null;
  thumbnail_url: string | null;
  footer: string | null;
  fields: AnnouncementField[];
  mention_role_ids: string[];
  mention_everyone: boolean;
  /** The message text starts on a new line after the mentions. */
  mention_newline: boolean;
}

/** What a variable is asked as when its template is sent. */
export type AnnouncementVariableType = 'text' | 'number' | 'link' | 'user' | 'role' | 'channel';

export interface AnnouncementTemplateEntry extends AnnouncementFields {
  id: string;
  name: string;
  sub_command_name: string;
  channel_id: string | null;
  /** The `{names}` asked for when it is sent. */
  variables: string[];
  /** The type of each variable, by name. */
  variable_types: Record<string, AnnouncementVariableType>;
  /** A line of help under each variable's box, by name. */
  variable_descriptions: Record<string, string>;
  /** The faint example inside each variable's box, by name. */
  variable_placeholders: Record<string, string>;
}

export interface AnnouncementTemplates {
  templates: AnnouncementTemplateEntry[];
  max_templates: number;
  /** What stops announcements from being sent right now (a missing permission). */
  warnings: string[];
}

export interface AnnouncementEntry extends AnnouncementFields {
  id: string;
  template_name: string | null;
  channel_id: string;
  message_id: string;
  status: 'sent' | 'deleted';
  sent_by?: UserProfile;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
}

/** `flame`: answers come from the service Flame offers. `own`: from one the server brings. */
export type ChatMode = 'flame' | 'own';

export interface ChatCompletionLimits {
  context_messages: [number, number];
  context_minutes: [number, number];
  max_input_chars: [number, number];
  temperature: [number, number];
  top_p: [number, number];
  penalty: [number, number];
  max_tokens: [number, number];
  user_daily_limit: [number, number];
  guild_daily_limit: [number, number];
  max_channels: number;
}

export interface ChatPreset {
  id: string;
  label: string;
  base_url: string;
  model: string;
}

export interface ChatCompletionConfig {
  enabled: boolean;
  channel_ids: string[];
  mode: ChatMode;
  base_url: string | null;
  model: string | null;
  system_prompt: string | null;
  temperature: number | null;
  top_p: number | null;
  presence_penalty: number | null;
  frequency_penalty: number | null;
  max_tokens: number | null;
  context_messages: number;
  context_minutes: number;
  max_input_chars: number;
  user_daily_limit: number;
  guild_daily_limit: number;
}

/** The settings as the dashboard gets them: whether a key is stored (its last characters), never the key. */
export interface ChatCompletionView extends ChatCompletionConfig {
  has_api_key: boolean;
  api_key_hint: string | null;
  warnings: string[];
  premium: boolean;
  limits: Record<ChatMode, ChatCompletionLimits>;
  presets: ChatPreset[];
  flame: {
    configured: boolean;
    model: string;
    used_today: number;
    daily_limit: number;
    guild_used_today: number;
    guild_daily_limit: number;
  };
  default_prompt: string;
}

export interface ChatCompletionTest {
  ok: true;
  ms: number;
  reply: string;
}

/** How many answers one member got today, with the name and avatar to show. */
export interface ChatCompletionMemberUsage {
  user: UserProfile;
  today: number;
  all_time: number;
}

/** The Statistic tab: today's answers for this server, and per member. */
export interface ChatCompletionStats {
  used_today: number;
  /** The answers the server gets a day; 0 means no limit. */
  daily_limit: number;
  /** The answers each member gets a day; 0 means no limit. */
  member_daily_limit: number;
  members_today: number;
  /** Flame's own service across every server, or null while the server brings its own key. */
  shared: { used_today: number; daily_limit: number } | null;
  /** Most answers first. */
  members: ChatCompletionMemberUsage[];
  /** Answers per period, in chronological order, for the line chart. */
  series: { label: string; count: number }[];
}

/** A band of the board and the ink written on it. */
export interface BingoBand {
  color: string;
  text: string;
}

/** Bingo: the 12 questions of one round, their points and how the board looks. */
export interface BingoBoardStyle {
  background: string;
  /** The cell body under the band. */
  tile: string;
  /** The question text on that body. */
  text: string;
  title_color: string;
  subtitle_color: string;
  /** The band of the nine main cells, and of the bonus cells 10, 11 and 12. */
  box: BingoBand;
  bonus_1: BingoBand;
  bonus_2: BingoBand;
  bonus_3: BingoBand;
  radius: number;
  show_numbers: boolean;
  show_points: boolean;
}

export interface BingoBoard {
  title: string;
  subtitle: string;
  footer: string;
  /** 12 questions, index 0 is question 1. */
  questions: string[];
  /** 12 point values, a wrong answer costs the same. */
  points: number[];
  style: BingoBoardStyle;
}

/** A board: saved on its own, and one can be assigned to a round. `updated_at` is null until it is saved
 *  for the first time, and `id` is empty for the empty board a round starts from. */
export interface BingoDesign {
  id: string;
  round_id: string | null;
  round_tag: string | null;
  board: BingoBoard;
  updated_at: string | null;
}

export type BingoRoundStatus = 'open' | 'closed' | 'ignored';
export type BingoTogetherMode = 'off' | 'positive' | 'negative';
/** `thread`: rounds are threads in a forum. `channel`: one text channel, started and stopped with /bingo-manager. */
export type BingoMode = 'thread' | 'channel';

export interface BingoRound {
  id: string;
  tag: string;
  channel_id: string;
  channel_name: string;
  status: BingoRoundStatus;
  together_mode: BingoTogetherMode;
  design_id: string | null;
  has_design: boolean;
  board_ready: boolean;
  has_answers: boolean;
  /** The 12 correct answers, once they are set. */
  correct_answers: string | null;
  entries: number;
  ranked_entries: number;
  top_score: number | null;
  created_at: string;
}

export interface BingoLimits {
  question: number;
  title: number;
  subtitle: number;
  footer: number;
  points: number;
  regex: number;
}

export interface BingoConfig {
  mode: BingoMode;
  channel_id: string | null;
  tag_regex: string | null;
  participant_role_id: string | null;
  newcomer_role_id: string | null;
  positive_role_id: string | null;
  negative_role_id: string | null;
  upper_threshold: number | null;
  lower_threshold: number | null;
  warnings: string[];
  defaults: { board: BingoBoard };
  limits: BingoLimits;
}

export interface BingoEntry {
  id: string;
  user_id: string;
  user_name: string;
  answers: string;
  score: number;
  final_score: number;
  is_ranked: boolean;
  position: number | null;
  created_at: string;
}

export interface BingoEntries {
  entries: BingoEntry[];
  correct_answers: string | null;
  pagination: Pagination;
}

export interface InvasionOverview {
  total_players: number;
  total_items: number;
  total_rounds: number;
  total_round_players: number;
  total_actions: number;
  total_transactions: number;
  rounds_by_status: Record<string, number>;
  players_by_type: Record<string, number>;
  items_by_rarity: Record<string, number>;
}

export type InvasionLeaderboardRange = '7d' | '30d' | 'all';

/** One player as the leaderboard ranks them: the totals of the chosen window and the balance held now. */
export interface InvasionLeaderboardPlayer {
  id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  type: InvasionPlayerType;
  level: number;
  coins: number;
  rounds: number;
  wins: number;
  damage: number;
  /** The average performance score of the rounds that ranked by performance. */
  performance: number;
  /** `wins / rounds`, from 0 to 1. */
  win_rate: number;
}

export interface InvasionLeaderboardTotals {
  rounds: number;
  active_rounds: number;
  players: number;
  member_players: number;
  system_players: number;
  fights: number;
  actions: number;
  transactions: number;
  /** The coins every player holds right now. */
  coins: number;
}

/** The five rankings the leaderboard can sort by. */
export interface InvasionLeaderboardTop {
  coins: InvasionLeaderboardPlayer[];
  level: InvasionLeaderboardPlayer[];
  wins: InvasionLeaderboardPlayer[];
  damage: InvasionLeaderboardPlayer[];
  performance: InvasionLeaderboardPlayer[];
}

export interface InvasionLeaderboardDay {
  day: string;
  started: number;
  finished: number;
}

export interface InvasionLeaderboardComposition {
  players_by_type: Record<string, number>;
  system_by_kind: Record<string, number>;
}

export interface InvasionLeaderboardMover {
  id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  type: InvasionPlayerType;
  amount: number;
}

export interface InvasionLeaderboardEconomy {
  earned: number;
  spent: number;
  net: number;
  by_type: Record<string, number>;
  top_earners: InvasionLeaderboardMover[];
  top_spenders: InvasionLeaderboardMover[];
}

export interface InvasionLeaderboardItemStat {
  id: string;
  name: string;
  count: number;
}

export interface InvasionLeaderboardItems {
  by_rarity: Record<string, number>;
  top_used: InvasionLeaderboardItemStat[];
  top_owned: InvasionLeaderboardItemStat[];
}

export interface InvasionLeaderboardRecent {
  id: string;
  number: number;
  type: InvasionRoundType;
  status: InvasionRoundStatus;
  created_at: string;
  players: number;
  reward_pool: number;
  mvp_name: string | null;
  last_hit_name: string | null;
  top_damage_name: string | null;
  top_damage: number;
}

export interface InvasionLeaderboardHighlights {
  biggest_damage: { player_id: string; name: string; avatar_url: string | null; amount: number } | null;
  richest: InvasionLeaderboardPlayer | null;
  highest_level: InvasionLeaderboardPlayer | null;
  most_active: InvasionLeaderboardPlayer | null;
}

/** The whole Invasion leaderboard over one window: counts, rankings, volume, make-up, coin flow, items,
 *  recent rounds and highlights. */
export interface InvasionLeaderboard {
  range: InvasionLeaderboardRange;
  totals: InvasionLeaderboardTotals;
  top: InvasionLeaderboardTop;
  activity: InvasionLeaderboardDay[];
  composition: InvasionLeaderboardComposition;
  economy: InvasionLeaderboardEconomy;
  items: InvasionLeaderboardItems;
  recent: InvasionLeaderboardRecent[];
  highlights: InvasionLeaderboardHighlights;
}

export type InvasionChannelType = 'thread' | 'channel';
export type InvasionPlayerLevellingMode = 'schema' | 'built_in';

export interface InvasionPlayerLevelRole {
  role_id: string;
  level: number;
  /** The most coins one round may pay a member holding this role. Absent means no cap of its own. */
  max_coin_rewards?: number;
}

/** A rank of the guild's own ladder for system players (bosses). Not a rarity: a rank caps what a round
 *  against that boss may pay a member, and a mission pays it outright. */
export interface InvasionSystemRank {
  id: string;
  name: string;
  level: number;
  max_coin_rewards: number;
  emoji: InvasionEmoji;
  mission_daily_limit: number;
  mission_required_wins: number;
  is_mission: boolean;
  is_dropping_loot: boolean;
}

export type InvasionSystemRankInput = Omit<InvasionSystemRank, 'id'>;

export interface InvasionPlayerLevelStat {
  level: number;
  hp: number;
  mana: number;
  agility: number;
  attack: number;
  defense: number;
  stamina: number;
  accuracy: number;
}

export type InvasionPlayerType = 'user' | 'system';

/** What a system player stands in for. A member never has one. */
export type InvasionSystemKind = 'mission' | 'challenge' | 'training' | 'raid';

/** How a system player's stat tuning is read: a weight is a percentage of the level's own value, an amount
 *  is the stat itself. */
export type InvasionStatType = 'weight' | 'amount';

/** A system player's per-stat tuning. A weight of 100 keeps the level's value; an amount replaces it.
 *  Missing means the level's own value either way. */
export interface InvasionPlayerStatData {
  hp?: number;
  mana?: number;
  agility?: number;
  attack?: number;
  defense?: number;
  stamina?: number;
  accuracy?: number;
}

/** Everything a system player is besides its stats, kept in one jsonb: the kind of fight it stands in for,
 *  the guild's rank it belongs to, the quotes it speaks when a round opens, how it behaves, the colour of its
 *  card and how its stats are built. A member carries none. */
export interface InvasionSystemMeta {
  kind: InvasionSystemKind;
  rank_id: string | null;
  /** One is picked at random per round it opens. */
  quotes: string[];
  /** A free description of how it should act, for a future boss AI. */
  personality: string | null;
  /** The embed colour of its card as `#RRGGBB`, or null to keep the module's own colour. */
  color: string | null;
  /** Whether `stat_data` holds percentages of the level's stats or the stats themselves. */
  stat_type: InvasionStatType;
  /** The per-stat tuning used when a boss that is not a training opponent fights. */
  stat_data: InvasionPlayerStatData;
}

/** The system player fields the dashboard sends. Every one is optional so a save only changes what it has. */
export interface InvasionSystemMetaInput {
  kind?: InvasionSystemKind;
  rank_id?: string | null;
  quotes?: string[];
  personality?: string | null;
  color?: string | null;
  stat_type?: InvasionStatType;
  stat_data?: InvasionPlayerStatData;
}

/** A row of the invasion player table. A user only exists after `/invasion register`. */
export interface InvasionPlayer {
  id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  type: InvasionPlayerType;
  system_meta: InvasionSystemMeta | null;
  coins: number;
  level: number;
  guild_level: number | null;
  terms_accepted_at: string | null;
  created_at: string;
}

export type InvasionTransactionType =
  'purchase' | 'sale' | 'reward' | 'refund' | 'mod_grant' | 'mod_revoke' | 'grant' | 'upgrade' | 'claim' | 'trade';

export type InvasionRoundType =
  | 'raid'
  | 'challenge'
  | 'versus'
  | 'mission'
  | 'training'
  | 'tournament_round_of_16'
  | 'tournament_quarterfinals'
  | 'tournament_semifinals'
  | 'tournament_final';

export type InvasionRoundStatus = 'started' | 'finished';

export type InvasionRoundMvpCalculation = 'performance' | 'damage_dealt';

/** A row of the invasion round table: what kind of round it is, its state, where it was held and how
 *  many players joined it. */
export interface InvasionRound {
  id: string;
  number: number;
  type: InvasionRoundType;
  status: InvasionRoundStatus;
  mvp_calculation: InvasionRoundMvpCalculation;
  difficulty: number;
  channel_id: string | null;
  channel_name: string | null;
  channel_type: number | null;
  player_count: number;
  created_at: string;
}

export type InvasionRoundPlayerStatus = 'alive' | 'dead';
export type InvasionRoundPlayerOutcome = 'win' | 'draw' | 'lose';

/** How a finished round paid one fighter: the coins, plus the breakdown that built them. Every key is
 *  optional, because a round that pays nothing keeps an empty object. */
export type InvasionRewardMetadata = {
  reward_type?: 'main' | 'mission' | 'training' | 'challenge' | 'versus' | 'tournament';
  base_calc?: number;
  gear_breakdown?: { gear1: number; gear2: number; gear3: number };
  mvp_bonus?: number;
  performance_points?: number;
  performance_actions?: number;
  performance_participation?: number;
  performance_span?: number;
  mvp_split?: number;
  cap_scope?: 'rank' | 'max';
  failure_penalty?: number;
  last_hit_bonus?: number;
  capped?: boolean;
  cap_amount?: number;
  rank_name?: string;
  rank_role_id?: string | null;
  system_rank_name?: string | null;
  original_total?: number;
  tardiness_days?: number;
  penalty_percent?: number;
  tardiness_cut?: number;
  mission_rank?: string;
  tournament_stage?: InvasionTournamentStage;
  tournament_result?: 'win' | 'lose';
  drop_item_id?: string | null;
  drop_item_name?: string | null;
};

/** One fighter in a round's roster. A member's name and avatar are read from Discord; a system player keeps
 *  its stored name. `effects` is how many effects are on it right now. `reward_coins` and `reward_metadata`
 *  are what the round's settlement paid, and stay empty until the round finishes. */
export interface InvasionRoundRosterPlayer {
  id: string;
  player_id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  type: InvasionPlayerType;
  team: number;
  rank: number;
  level: number;
  hp: number;
  max_hp: number;
  mana: number;
  max_mana: number;
  attack: number;
  defense: number;
  agility: number;
  stamina: number;
  accuracy: number;
  status: InvasionRoundPlayerStatus;
  outcome: InvasionRoundPlayerOutcome | null;
  damage_dealt: number;
  effects: number;
  joined_at: string;
  reward_coins: number;
  reward_metadata: InvasionRewardMetadata;
  performance_points: number;
  performance_actions: number;
}

/** A round and its fighters, for the roster accordion. */
export interface InvasionRoundRoster {
  round: InvasionRound;
  players: InvasionRoundRosterPlayer[];
  total: number;
}

/** One round a player took part in, for the player accordion's Rounds tab. */
export interface InvasionPlayerRound {
  id: string;
  number: number;
  type: InvasionRoundType;
  status: InvasionRoundStatus;
  created_at: string;
  team: number;
  outcome: InvasionRoundPlayerOutcome | null;
  damage_dealt: number;
  mvp: boolean;
}

/** One turn of a round's battle log, as the Actions tab reads it. `action` is the rendered battle text with
 *  mentions already turned into names. */
export interface InvasionRoundAction {
  id: string;
  order: number;
  player_id: string;
  user_id: string;
  name: string;
  avatar_url: string | null;
  type: InvasionPlayerType;
  item_id: string | null;
  item_name: string | null;
  action: string;
  damage: number;
  is_success: boolean;
  skipped: boolean;
  rejected: boolean;
  created_at: string;
}

/** A row of the invasion transaction table: one coin movement, or one item grant. `item_name` is the
 *  snapshot taken when the movement was written, so it stays readable after the item changes. */
export interface InvasionTransaction {
  id: string;
  player_id: string;
  player_user_id: string;
  player_name: string;
  player_avatar_url: string | null;
  player_type: InvasionPlayerType;
  item_id: string | null;
  item_name: string | null;
  amount: number;
  type: InvasionTransactionType;
  /** The reason a moderator typed for a movement made by hand; null for the module's own movements. */
  reason: string | null;
  created_at: string;
}

/** One item a player holds, as the dashboard's inventory lists it. */
export interface InvasionPlayerItem {
  id: string;
  item_id: string;
  name: string;
  type: string;
  description: string | null;
  rarity_id: string | null;
  rarity_name: string | null;
  rarity_emoji: string | null;
  element_name: string | null;
  icon: string | null;
  count: number;
  remaining_uses: number;
  /** Whether using it spends a use: a tool or a consumable. */
  depreciating: boolean;
  /** Whether the inventory counts the copies held: every type but a technique. */
  counted: boolean;
  level: number;
  created_at: string;
}

/** One player's progress with one element, as the dashboard's read-only affinity view lists it. */
export interface InvasionPlayerAffinity {
  id: string;
  name: string;
  /** The element's icon in the form a message shows; null when the guild never uploaded one. */
  emoji: string | null;
  /** Successful technique uses of an item attuned to this element. */
  uses: number;
  unlocked: boolean;
  /** The percentage points this element adds to its own release chance right now. */
  mastery: number;
}

/** What hitting a fatigue threshold does to a strike: `damage_*` scale the blow, `self_*` make the
 *  exhausted attacker take a share of the strike's full damage as recoil. */
export type InvasionFatiguePenalty = 'damage_trisect' | 'damage_halve' | 'damage_null' | 'self_trisect' | 'self_halve' | 'self_full';

export const INVASION_FATIGUE_PENALTIES: InvasionFatiguePenalty[] = [
  'damage_trisect',
  'damage_halve',
  'damage_null',
  'self_trisect',
  'self_halve',
  'self_full',
];

/** One fatigue threshold and what a fighter at or above it suffers. */
export interface InvasionFatigueTier {
  threshold: number;
  penalties: InvasionFatiguePenalty[];
}

/** The stages of a tournament, in the order they are played. */
export type InvasionTournamentStage = 'round_of_16' | 'quarterfinals' | 'semifinals' | 'final';

export const INVASION_TOURNAMENT_STAGES: InvasionTournamentStage[] = ['round_of_16', 'quarterfinals', 'semifinals', 'final'];

/** What one tournament stage pays its winner and its loser. */
export interface InvasionTournamentReward {
  win: number;
  lose: number;
}

export type InvasionTournamentRewards = Record<InvasionTournamentStage, InvasionTournamentReward>;

export type InvasionTournamentStatus = 'started' | 'finished';

/** One fighter in a tournament bracket card. */
export interface InvasionTournamentFighter {
  player_id: string;
  user_id: string | null;
  name: string;
  avatar_url: string | null;
  type: InvasionPlayerType;
  damage_dealt: number;
  outcome: InvasionRoundPlayerOutcome | null;
}

/** One tournament round in the bracket: its stage, its state and its two fighters. */
export interface InvasionTournamentRound {
  id: string;
  number: number;
  stage: InvasionTournamentStage;
  status: InvasionRoundStatus;
  channel_id: string | null;
  winner_player_id: string | null;
  players: InvasionTournamentFighter[];
}

/** A tournament event and every round of it, for the dashboard bracket. */
export interface InvasionTournament {
  id: string;
  stage: InvasionTournamentStage;
  /** The stage the event opened at; a short event starts later in the bracket. */
  start_stage: InvasionTournamentStage;
  status: InvasionTournamentStatus;
  winner_player_id: string | null;
  winner_name: string | null;
  created_at: string;
  rounds: InvasionTournamentRound[];
}

/** The outcome of one advance: the stage it closed, the stage it opened, the rounds it created (none when
 *  it closed the event) and the champion's name when it did. */
export interface InvasionTournamentAdvance {
  stage: InvasionTournamentStage;
  next: InvasionTournamentStage | null;
  round_ids: string[];
  winner_name: string | null;
}

/** One tournament event as the list table reads it, without its rounds. */
export interface InvasionTournamentRow {
  id: string;
  stage: InvasionTournamentStage;
  start_stage: InvasionTournamentStage;
  status: InvasionTournamentStatus;
  pairs: number;
  finished_pairs: number;
  winner_player_id: string | null;
  winner_name: string | null;
  created_at: string;
}

export interface InvasionConfig {
  channel_type: InvasionChannelType;
  channel_id: string | null;
  active_tag_id: string | null;
  player_levelling_mode: InvasionPlayerLevellingMode;
  player_level_roles: InvasionPlayerLevelRole[];
  player_level_stats: InvasionPlayerLevelStat[];
  participant_role_id: string | null;
  freeze_shop: boolean;
  /** Keeps a banner with the registration and shop doors in a running raid's channel, reposted after three
   *  minutes without a message. */
  sticky_message: boolean;
  starting_coins: number;
  /** How many relics a member may hold at once; buying another replaces the one they wear. */
  player_max_relics: number;
  alias_threshold: number;
  punish_chance: number;
  /** How much faster, as a percent of the enemy's agility, a fighter must be to earn an extra action. */
  double_turn_agility_threshold: number;
  /** Percent chance (0-100) that an eligible fighter earns its extra action. */
  double_turn_chance: number;
  passive_regen: InvasionPassiveRegen;
  /** The fatigue thresholds and their penalties, low to high. */
  fatigue_penalties: InvasionFatigueTier[];
  /** What each tournament stage pays its winner and its loser. */
  tournament_rewards: InvasionTournamentRewards;
  /** How system fighters handle idle turns and breaking out of control effects. */
  system_control: InvasionSystemControl;
  /** How many turns a raid's opening blessing and the boss's malevolent last. */
  raid_protection_duration: InvasionRaidProtection;
  warnings: string[];
}

/** How many turns a raid's opening protection lasts, 0 turning one off. */
export interface InvasionRaidProtection {
  blessing: number;
  malevolent: number;
}

export type InvasionBreakControlEffect = 'paralyzed' | 'sleep' | 'confuse';

export interface InvasionSystemControl {
  idle_chance: number;
  break_control_chance: number;
  break_control_effects: InvasionBreakControlEffect[];
  shockwaves_damage: number;
}

/** How a passive recovery reads its value: a percentage of the stat's maximum, or a flat amount. */
export type InvasionRegenMode = 'percent' | 'flat';

/** What one side of a fight recovers at the end of a turn. Stamina is a percentage of its 100-point cap. */
export interface InvasionRegenSide {
  hp_mode: InvasionRegenMode;
  hp_value: number;
  hp_capped: number;
  mana_mode: InvasionRegenMode;
  mana_value: number;
  mana_capped: number;
  stamina_value: number;
  stamina_capped: number;
}

/** A system player's recovery, one per kind of fight it stands in for. */
export type InvasionRegenSystem = Record<InvasionSystemKind, InvasionRegenSide>;

/** Passive recovery split by who the fighter is. */
export interface InvasionPassiveRegen {
  user: InvasionRegenSide;
  system: InvasionRegenSystem;
}

/** What using an item of a rarity costs in stamina, split by who uses it. */
export interface InvasionStaminaCost {
  user: number;
  system: Record<InvasionSystemKind, number>;
}

/** A partial stamina cost, as a small patch sends it. */
export interface InvasionStaminaCostPatch {
  user?: number;
  system?: Partial<Record<InvasionSystemKind, number>>;
}

export interface InvasionEmoji {
  raw: string | null;
  raw_disabled: string | null;
  discord: string | null;
  discord_disabled: string | null;
}

export type InvasionEffectType = 'instant' | 'buff' | 'debuff' | 'polarity';
export type InvasionEffectDomain =
  | 'defensive'
  | 'offensive'
  | 'recovery'
  | 'perception'
  | 'amplifier'
  | 'debilitator'
  | 'infection'
  | 'control'
  | 'cleanser'
  | 'denial'
  | 'immunity'
  | 'revival'
  | 'decisive';
export type InvasionEffectStacking = 'separate' | 'refresh' | 'replace' | 'increase' | 'increase_entity_reset' | 'ignore';
export type InvasionEffectValueType = 'number' | 'percent' | 'multiplier' | 'none';
export type InvasionItemType = 'consumable' | 'technique' | 'tool' | 'material' | 'relic';
export type InvasionShopResetType = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type InvasionRequirement =
  | { type: 'role'; role_id: string }
  | { type: 'item'; item_key: string }
  | { type: 'and'; requirements: InvasionRequirement[] }
  | { type: 'or'; requirements: InvasionRequirement[] };

export interface InvasionAffinity {
  id: string;
  guild_id: string;
  name: string;
  /** Ids of the base elements this one combines; empty for a base element. */
  composite: string[];
  emoji: InvasionEmoji;
  /** The nature release a landed technique of this element may apply, or null for none. */
  release_effect_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvasionRarity {
  id: string;
  guild_id: string;
  name: string;
  /** Higher is rarer. */
  level: number;
  emoji: InvasionEmoji;
  /** Seeds a new item's transaction props; an item may still override them. */
  default_shop_price: number;
  /** What upgrading an item of this rarity costs at each level above the first, in coins, from level 2. */
  upgrade_costs: number[];
  default_shop_stocks: number | null;
  default_shop_reset: InvasionShopResetType | null;
  default_reward_chance: number;
  /** How many of this tier one member may buy per item period; null means uncapped. */
  purchase_cap: number | null;
  /** What using an item of this rarity costs in stamina, per kind of user. */
  stamina_consumption: InvasionStaminaCost;
  created_at: string;
  updated_at: string;
}

export type InvasionEffectTarget = 'single' | 'aoe' | 'all';

/** One way an effect's value may be read: what a new reference starts with, the smallest and largest it may
 *  take, and the measure it is written in. */
export interface InvasionEffectValue {
  value: number;
  min: number;
  max: number;
  type: InvasionEffectValueType;
}

/** An effect definition. It is a code constant shared by every guild; only the emoji it shows is this
 *  server's own. */
export interface InvasionItemEffect {
  key: string;
  name: string;
  description: string | null;
  emoji: InvasionEmoji;
  /** The word after the number when the effect is listed in battle, e.g. `Damage`. */
  unit: string;
  type: InvasionEffectType;
  /** Whether a cleanse removes this effect. */
  default_is_cleansable: boolean;
  domain: InvasionEffectDomain;
  stacking_type: InvasionEffectStacking;
  default_turns: number | null;
  /** The turns an item reference may give this effect; a reference outside it is refused when saved. */
  default_turn_range: { min: number; max: number };
  /** Every way an item reference may read this effect's value, one entry per measure. The first entry is
   *  what a new reference starts with. */
  default_values: InvasionEffectValue[];
  /** What a new item reference starts with. */
  default_target: InvasionEffectTarget;
  /** Whether a new item reference aims at an enemy. */
  default_is_hostile: boolean;
  default_chance: number;
}

export interface InvasionItemEffectRef {
  key: string;
  value: number;
  value_type: InvasionEffectValueType;
  /** Turns the effect stays on the target from this item; 0 keeps it permanently, 1 applies on the turn it is used. */
  lasting_turns: number;
  target: InvasionEffectTarget;
  /** Percent chance (0-100) the effect lands once the item hits. */
  chance: number;
  /** Whether this effect aims at an enemy. */
  is_hostile: boolean;
}

export interface InvasionItem {
  id: string;
  guild_id: string;
  key: string;
  name: string;
  description: string | null;
  rarity_id: string | null;
  type: InvasionItemType;
  price: number;
  aliases: string[];
  requirements: InvasionRequirement[];
  cooldown: number;
  /** How many uses each new copy starts with. A copy that spends its last use is dropped. */
  max_uses: number;
  affinity_id: string | null;
  mana_cost: number;
  /** Hit chance, 0 to 100. 100 means the item's effects always apply. */
  accuracy: number;
  effects: InvasionItemEffectRef[];
  is_purchasable: boolean;
  is_rewardable: boolean;
  is_starter: boolean;
  /** What is on the shelf right now. */
  shop_stocks: number | null;
  /** The ceiling a restock returns `shop_stocks` to; null never restocks. */
  shop_stock_limit: number | null;
  shop_reset_type: InvasionShopResetType | null;
  /** The item this one evolves from; buying it consumes a copy of that item. */
  claim_item_id: string | null;
  /** Percent chance (0-100) the item drops when awarded. Only meaningful while rewardable. */
  reward_chance: number;
  wishlist_count: number;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface InvasionItemInput {
  key?: string;
  name: string;
  description?: string | null;
  rarity_id: string;
  type: InvasionItemType;
  aliases?: string[];
  price?: number;
  cooldown?: number;
  max_uses?: number;
  affinity_id?: string | null;
  mana_cost?: number;
  /** Hit chance, 0 to 100. Missing means 100 (always applies). */
  accuracy?: number;
  effects?: InvasionItemEffectRef[];
  requirements?: InvasionRequirement[];
  is_purchasable?: boolean;
  is_rewardable?: boolean;
  is_starter?: boolean;
  shop_stocks?: number | null;
  shop_stock_limit?: number | null;
  shop_reset_type?: InvasionShopResetType | null;
  reward_chance?: number;
  claim_item_id?: string | null;
}

export interface InvasionItemMeta {
  affinities: InvasionAffinity[];
  rarities: InvasionRarity[];
  effects: InvasionItemEffect[];
  releases: InvasionRelease[];
}

/** One base rule a release carries; a combined release is the union of the bases it names. */
export type InvasionReleaseBase = 'heat' | 'drown' | 'shock' | 'repel' | 'void' | 'origin' | 'weight';

/** A nature release an element may link to: what it does, on the victim of a landed technique. */
export interface InvasionRelease {
  key: string;
  name: string;
  description: string;
  bases: InvasionReleaseBase[];
}

export interface InvasionRarityInput {
  name: string;
  level: number;
  emoji?: Partial<InvasionEmoji>;
  default_shop_price?: number;
  upgrade_costs?: number[];
  default_shop_stocks?: number | null;
  default_shop_reset?: InvasionShopResetType | null;
  default_reward_chance?: number;
  purchase_cap?: number | null;
  stamina_consumption?: InvasionStaminaCostPatch;
}

export interface InvasionAffinityInput {
  name: string;
  composite?: string[];
  emoji?: Partial<InvasionEmoji>;
  release_effect_key?: string | null;
}

/** The image dropped on a Discord emoji field. The server builds the emoji name from the kind and the
 *  definition's name (`element_fire`, `rarity_s`, `..._d` for the off variant) and registers it on the bot. */
export interface InvasionEmojiUploadInput {
  kind: 'element' | 'rarity' | 'effect' | 'rank';
  name: string;
  disabled: boolean;
  /** A data URL: image/png, image/jpeg or image/gif. */
  image: string;
  /** The mention the field already stores, so the server replaces that emoji instead of leaving it behind. */
  previous?: string | null;
}

/** The registered application emoji: its name and the mention to store on the definition. */
export interface InvasionEmojiUpload {
  name: string;
  mention: string;
}

export interface AuditFilters {
  actions: string[];
  actors: UserProfile[];
}

export interface AuditQuery {
  page: number;
  limit: number;
  /** ISO instants. */
  from?: string;
  to?: string;
  action?: string;
  actor?: string;
  q?: string;
  module?: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

/** A dev portal account: signed in with a username and password, never with Discord. */
export interface DevUser {
  id: string;
  username: string;
  display_name: string | null;
  last_login_at: string | null;
}

export interface DevSessionInfo {
  created_at: string;
  expires_at: string;
  device: string | null;
  ip: string | null;
}

/** The bot's vitals as the `/api/dev/live` event stream sends them, read from memory on every tick. Uptime is
 *  counted in the browser, from the overview it already loaded. */
export interface DevLiveStats {
  ping: number;
  memory_bytes: number;
  guilds: number;
  members: number;
}

export interface DevOverview {
  bot: {
    name: string | null;
    avatar_url: string | null;
    uptime_seconds: number;
    ping: number;
    memory_bytes: number;
    guilds: number;
    guild_rows: number;
    members: number;
    premium_guilds: number;
    installed_modules: number;
  };
  activity: {
    actions_24h: number;
    top_modules: { id: string; name: string; count: number }[];
    recent_guilds: DevGuild[];
  };
  dev: {
    users: number;
    active_sessions: number;
  };
}

export interface DevGuild {
  id: string;
  name: string;
  icon_url: string | null;
  member_count: number | null;
  bot_present: boolean;
  premium: boolean;
  /** The permanent flag on its own, before `premium_until` is considered. */
  manual_premium: boolean;
  premium_until: string | null;
  joined_at: string;
  installed_modules?: number;
}

export interface DevGuildQuery {
  page: number;
  limit: number;
  search?: string;
  premium?: boolean;
  sort: 'joined_desc' | 'joined_asc' | 'members_desc' | 'name_asc';
}

export type DevAuditTab = 'sessions' | 'logins' | 'attempts';

export interface DevAuditUser {
  id: string;
  username: string;
  display_name: string | null;
}

export interface DevAuditSession {
  id: string;
  user_id: string;
  ip: string | null;
  user_agent: string | null;
  device: string | null;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
  active: boolean;
  user: DevAuditUser | null;
}

export interface DevAuditLogin {
  id: string;
  user_id: string;
  session_id: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
  logged_out_at: string | null;
  user: DevAuditUser | null;
}

export interface DevAuditAttempt {
  id: string;
  username: string;
  user_id: string | null;
  success: boolean;
  reason: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
  user: DevAuditUser | null;
}

export type DevAuditRow = DevAuditSession | DevAuditLogin | DevAuditAttempt;

export interface DevAuditResult {
  tab: DevAuditTab;
  rows: DevAuditRow[];
  pagination: Pagination;
  counts: { sessions: number; logins: number; attempts: number };
}

/** The exceptions and sweep endpoints are the same for every module that guards roles. */
const roleRules = <Rules>(moduleId: string) => {
  const base = (guildId: string) => `/guilds/${guildId}/m/${moduleId}`;
  return {
    rules: (guildId: string) => apiCall<Rules>(`${base(guildId)}/rules`),
    addException: (guildId: string, target: Pick<RoleExemption, 'target_type' | 'target_id' | 'scope'>) =>
      apiCall<Rules>(`${base(guildId)}/exceptions`, 'POST', target),
    removeException: (guildId: string, target: Pick<RoleExemption, 'target_type' | 'target_id'>) =>
      apiCall<Rules>(`${base(guildId)}/exceptions/${target.target_type}/${target.target_id}`, 'DELETE'),
    removeRole: (guildId: string, roleId: string) => apiCall<Rules>(`${base(guildId)}/roles/${roleId}`, 'DELETE'),
  };
};

export const api = {
  botInfo: () => apiCall<BotInfo>('/bot/info'),
  me: () => apiCall<Me>('/auth/me'),
  logout: () => apiCall<{ success: boolean }>('/auth/logout', 'POST'),
  guilds: () => apiCall<UserGuild[]>('/users/@me/guilds'),

  modules: (guildId: string) => apiCall<ModuleEntry[]>(`/guilds/${guildId}/modules`),
  installModule: (guildId: string, moduleId: string) =>
    apiCall<{ success: boolean }>(`/guilds/${guildId}/modules/${moduleId}/install`, 'POST'),
  setModuleEnabled: (guildId: string, moduleId: string, enabled: boolean) =>
    apiCall<{ success: boolean }>(`/guilds/${guildId}/modules/${moduleId}/enabled`, 'PUT', { enabled }),
  uninstallModule: (guildId: string, moduleId: string) => apiCall<{ success: boolean }>(`/guilds/${guildId}/modules/${moduleId}`, 'DELETE'),

  slash: (guildId: string) => apiCall<{ commands: SlashCommand[] }>(`/guilds/${guildId}/slash`),
  slashRegister: (guildId: string, name: string) =>
    apiCall<{ success: boolean }>(`/guilds/${guildId}/slash/commands/${encodeURIComponent(name)}`, 'PUT'),
  slashPurge: (guildId: string, all: boolean) => apiCall<{ removed: string[] }>(`/guilds/${guildId}/slash/purge`, 'POST', { all }),
  slashUnregister: (guildId: string, name: string) =>
    apiCall<{ success: boolean }>(`/guilds/${guildId}/slash/commands/${encodeURIComponent(name)}`, 'DELETE'),

  settings: (guildId: string) => apiCall<GuildSettings>(`/guilds/${guildId}/settings`),
  botProfile: (guildId: string) => apiCall<BotProfile>(`/guilds/${guildId}/bot-profile`),
  updateBotProfile: (guildId: string, patch: { nickname?: string | null; avatar?: string | null; background?: string | null }) =>
    apiCall<BotProfile>(`/guilds/${guildId}/bot-profile`, 'PUT', patch),
  updateSettings: (guildId: string, patch: Partial<GuildSettings>) => apiCall<GuildSettings>(`/guilds/${guildId}/settings`, 'PUT', patch),
  roles: (guildId: string) => apiCall<DiscordRole[]>(`/guilds/${guildId}/roles`),
  channels: (guildId: string) => apiCall<DiscordChannel[]>(`/guilds/${guildId}/channels`),

  auditLogs: (guildId: string, query: AuditQuery) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') params.set(key, String(value));
    return apiCall<{ logs: AuditLogEntry[]; pagination: Pagination }>(`/guilds/${guildId}/audit-logs?${params}`);
  },
  quotes: (guildId: string, query: { page: number; limit: number; status?: string; search?: string }) =>
    apiCall<{ quotes: QuoteEntry[]; pagination: Pagination }>(
      `/guilds/${guildId}/m/quotes/quotes?page=${query.page}&limit=${query.limit}${query.status ? `&status=${query.status}` : ''}${query.search ? `&search=${encodeURIComponent(query.search)}` : ''}`,
    ),
  deleteQuote: (guildId: string, id: string, reason: string) =>
    apiCall<QuoteDeleteResult>(`/guilds/${guildId}/m/quotes/quotes/${id}`, 'DELETE', { reason }),
  quoteSettings: (guildId: string) => apiCall<QuoteSettings>(`/guilds/${guildId}/m/quotes/settings`),
  updateQuoteSettings: (guildId: string, publishChannelId: string | null) =>
    apiCall<QuoteSettings>(`/guilds/${guildId}/m/quotes/settings`, 'PUT', { publish_channel_id: publishChannelId }),
  updateQuoteDailyLimit: (guildId: string, dailyLimit: number) =>
    apiCall<QuoteSettings>(`/guilds/${guildId}/m/quotes/settings`, 'PUT', { daily_limit: dailyLimit }),
  booster: {
    ...roleRules<BoosterRules>('booster'),
    setLogChannel: (guildId: string, channelId: string | null) =>
      apiCall<BoosterRules>(`/guilds/${guildId}/m/booster/log-channel`, 'PUT', { log_channel_id: channelId }),
    saveRole: (guildId: string, roleId: string, flags: BoosterRoleFlags) =>
      apiCall<BoosterRules>(`/guilds/${guildId}/m/booster/roles/${roleId}`, 'PUT', flags),
  },
  antiTamper: {
    ...roleRules<AntiTamperRules>('anti-tamper'),
    setReportChannel: (guildId: string, channelId: string | null) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/report-channel`, 'PUT', { report_channel_id: channelId }),
    addRole: (guildId: string, roleId: string) => apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/roles/${roleId}`, 'PUT'),
    setProtection: (guildId: string, kind: 'roles' | 'channels', enabled: boolean) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/protection/${kind}`, 'PUT', { enabled }),
    setRoleEnabled: (guildId: string, roleId: string, enabled: boolean) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/roles/${roleId}/enabled`, 'PUT', { enabled }),
    setChannelEnabled: (guildId: string, channelId: string, enabled: boolean) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/channels/${channelId}/enabled`, 'PUT', { enabled }),
    addChannel: (guildId: string, channelId: string) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/channels/${channelId}`, 'PUT'),
    removeChannel: (guildId: string, channelId: string) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/channels/${channelId}`, 'DELETE'),
    channelPermissions: (guildId: string, channelId: string) =>
      apiCall<ChannelPermissions>(`/guilds/${guildId}/m/anti-tamper/channels/${channelId}/permissions`),
    restoreChannel: (guildId: string, channelId: string) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/channels/${channelId}/restore`, 'POST'),
    lockChannel: (guildId: string, channelId: string) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/channels/${channelId}/lock`, 'POST'),
    addChannelException: (guildId: string, channelId: string, target: Pick<RoleExemption, 'target_type' | 'target_id'>) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/channels/${channelId}/exceptions`, 'POST', target),
    removeChannelException: (guildId: string, channelId: string, target: Pick<RoleExemption, 'target_type' | 'target_id'>) =>
      apiCall<AntiTamperRules>(
        `/guilds/${guildId}/m/anti-tamper/channels/${channelId}/exceptions/${target.target_type}/${target.target_id}`,
        'DELETE',
      ),
    logs: (guildId: string, query: { page: number; limit: number }) =>
      apiCall<{ logs: AntiTamperLog[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/anti-tamper/logs?page=${query.page}&limit=${query.limit}`,
      ),
    addRoleException: (guildId: string, roleId: string, target: Pick<RoleExemption, 'target_type' | 'target_id'>) =>
      apiCall<AntiTamperRules>(`/guilds/${guildId}/m/anti-tamper/roles/${roleId}/exceptions`, 'POST', target),
    removeRoleException: (guildId: string, roleId: string, target: Pick<RoleExemption, 'target_type' | 'target_id'>) =>
      apiCall<AntiTamperRules>(
        `/guilds/${guildId}/m/anti-tamper/roles/${roleId}/exceptions/${target.target_type}/${target.target_id}`,
        'DELETE',
      ),
  },
  autoremover: {
    config: (guildId: string) => apiCall<AutoremoverConfig>(`/guilds/${guildId}/m/autoremover/config`),
    updateConfig: (
      guildId: string,
      config: Pick<
        AutoremoverConfig,
        'enabled' | 'ttl_seconds' | 'target_ids' | 'remove_kinds' | 'exclude_mods' | 'exclude_admins' | 'exclude_pinned'
      >,
    ) => apiCall<AutoremoverConfig>(`/guilds/${guildId}/m/autoremover/config`, 'PUT', config),
    items: (guildId: string, query: { status?: string; page: number; limit: number }) =>
      apiCall<{ items: AutoremoverItem[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/autoremover/items?page=${query.page}&limit=${query.limit}${query.status ? `&status=${query.status}` : ''}`,
      ),
    cancel: (guildId: string, id: string) => apiCall<{ success: boolean }>(`/guilds/${guildId}/m/autoremover/items/${id}`, 'DELETE'),
  },
  chatCompletion: {
    config: (guildId: string) => apiCall<ChatCompletionView>(`/guilds/${guildId}/m/chat-completion/config`),
    /** `api_key`: left out keeps the stored key, null removes it, text replaces it. */
    updateConfig: (guildId: string, body: ChatCompletionConfig & { api_key?: string | null }) =>
      apiCall<ChatCompletionView>(`/guilds/${guildId}/m/chat-completion/config`, 'PUT', body),
    test: (guildId: string) => apiCall<ChatCompletionTest>(`/guilds/${guildId}/m/chat-completion/test`, 'POST'),
    stats: (guildId: string, range?: string) =>
      apiCall<ChatCompletionStats>(`/guilds/${guildId}/m/chat-completion/stats${range ? `?range=${range}` : ''}`),
  },
  ocrDetection: {
    config: (guildId: string) => apiCall<OcrDetectionConfig>(`/guilds/${guildId}/m/ocr-detection/config`),
    updateConfig: (guildId: string, config: Pick<OcrDetectionConfig, 'enabled' | 'report_channel_id' | 'threshold' | 'target_ids'>) =>
      apiCall<OcrDetectionConfig>(`/guilds/${guildId}/m/ocr-detection/config`, 'PUT', config),
    terms: (guildId: string) => apiCall<OcrTerms>(`/guilds/${guildId}/m/ocr-detection/terms`),
    saveTerms: (guildId: string, terms: { term: string; is_regex: boolean }[]) =>
      apiCall<OcrTerms>(`/guilds/${guildId}/m/ocr-detection/terms`, 'PUT', { terms }),
    restoreDefaults: (guildId: string) =>
      apiCall<OcrTerms & { restored: number }>(`/guilds/${guildId}/m/ocr-detection/terms/defaults`, 'POST'),
    deleteMessage: (guildId: string, id: string) =>
      apiCall<{ ok: boolean }>(`/guilds/${guildId}/m/ocr-detection/detections/${id}/delete`, 'POST'),
    ignore: (guildId: string, id: string, reason: string) =>
      apiCall<{ ok: boolean }>(`/guilds/${guildId}/m/ocr-detection/detections/${id}/ignore`, 'POST', { reason }),
    detections: (guildId: string, query: { page: number; limit: number; status?: string }) =>
      apiCall<{ items: OcrDetectionItem[]; pending: number; pagination: Pagination }>(
        `/guilds/${guildId}/m/ocr-detection/detections?page=${query.page}&limit=${query.limit}${query.status ? `&status=${query.status}` : ''}`,
      ),
  },
  fileSubmissions: {
    collections: (guildId: string) => apiCall<FileCollections>(`/guilds/${guildId}/m/file-submissions/collections`),
    create: (guildId: string, input: FileCollectionInput) =>
      apiCall<FileCollections>(`/guilds/${guildId}/m/file-submissions/collections`, 'POST', input),
    update: (guildId: string, id: string, input: FileCollectionInput) =>
      apiCall<FileCollections>(`/guilds/${guildId}/m/file-submissions/collections/${id}`, 'PUT', input),
    remove: (guildId: string, id: string) => apiCall<FileCollections>(`/guilds/${guildId}/m/file-submissions/collections/${id}`, 'DELETE'),
    groups: (guildId: string, query: { page: number; limit: number; collectionId?: string }) =>
      apiCall<{ groups: FileSubmissionGroup[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/file-submissions/submissions/groups?page=${query.page}&limit=${query.limit}${query.collectionId ? `&collection_id=${query.collectionId}` : ''}`,
      ),
    submissions: (guildId: string, query: { page: number; limit: number; status: string; collectionId: string; tag: string }) =>
      apiCall<{ submissions: FileSubmissionRow[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/file-submissions/submissions?page=${query.page}&limit=${query.limit}&status=${query.status}&collection_id=${query.collectionId}&tag=${encodeURIComponent(query.tag)}`,
      ),
    submission: (guildId: string, id: string) => apiCall<FileSubmissionRow>(`/guilds/${guildId}/m/file-submissions/submissions/${id}`),
    approve: (guildId: string, id: string) =>
      apiCall<FileSubmissionRow>(`/guilds/${guildId}/m/file-submissions/submissions/${id}/approve`, 'POST'),
    reject: (guildId: string, id: string, reason: string) =>
      apiCall<FileSubmissionRow>(`/guilds/${guildId}/m/file-submissions/submissions/${id}/reject`, 'POST', { reason }),
    upvotes: (guildId: string, id: string, upvotes: number) =>
      apiCall<FileSubmissionRow>(`/guilds/${guildId}/m/file-submissions/submissions/${id}/upvotes`, 'POST', { upvotes }),
  },
  announcements: {
    templates: (guildId: string) => apiCall<AnnouncementTemplates>(`/guilds/${guildId}/m/announcements/templates`),
    createTemplate: (guildId: string, body: Record<string, unknown>) =>
      apiCall<AnnouncementTemplates>(`/guilds/${guildId}/m/announcements/templates`, 'POST', body),
    updateTemplate: (guildId: string, id: string, body: Record<string, unknown>) =>
      apiCall<AnnouncementTemplates>(`/guilds/${guildId}/m/announcements/templates/${id}`, 'PUT', body),
    removeTemplate: (guildId: string, id: string) =>
      apiCall<AnnouncementTemplates>(`/guilds/${guildId}/m/announcements/templates/${id}`, 'DELETE'),
    list: (guildId: string, query: { page: number; limit: number }) =>
      apiCall<{ announcements: AnnouncementEntry[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/announcements/announcements?page=${query.page}&limit=${query.limit}`,
      ),
    get: (guildId: string, id: string) => apiCall<AnnouncementEntry>(`/guilds/${guildId}/m/announcements/announcements/${id}`),
    send: (guildId: string, body: Record<string, unknown>) =>
      apiCall<AnnouncementEntry>(`/guilds/${guildId}/m/announcements/announcements`, 'POST', body),
    edit: (guildId: string, id: string, body: Record<string, unknown>) =>
      apiCall<AnnouncementEntry>(`/guilds/${guildId}/m/announcements/announcements/${id}`, 'PUT', body),
    remove: (guildId: string, id: string) =>
      apiCall<{ success: boolean }>(`/guilds/${guildId}/m/announcements/announcements/${id}`, 'DELETE'),
  },
  roleColors: {
    list: (guildId: string) => apiCall<RoleColors>(`/guilds/${guildId}/m/role-colors/colors`),
    create: (guildId: string, input: RoleColorInput) => apiCall<RoleColors>(`/guilds/${guildId}/m/role-colors/colors`, 'POST', input),
    update: (guildId: string, id: string, input: RoleColorInput) =>
      apiCall<RoleColors>(`/guilds/${guildId}/m/role-colors/colors/${id}`, 'PUT', input),
    remove: (guildId: string, id: string) => apiCall<RoleColors>(`/guilds/${guildId}/m/role-colors/colors/${id}`, 'DELETE'),
    revert: (guildId: string, changeId: string) =>
      apiCall<RoleColors>(`/guilds/${guildId}/m/role-colors/changes/${changeId}/revert`, 'POST'),
    apply: (guildId: string, id: string, colors: string[]) =>
      apiCall<RoleColors>(`/guilds/${guildId}/m/role-colors/colors/${id}/apply`, 'POST', { colors }),
    changes: (guildId: string, query: { page: number; limit: number; colorId?: string }) =>
      apiCall<{ changes: RoleColorChange[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/role-colors/changes?page=${query.page}&limit=${query.limit}${query.colorId ? `&color_id=${query.colorId}` : ''}`,
      ),
  },
  invasion: {
    overview: (guildId: string) => apiCall<InvasionOverview>(`/guilds/${guildId}/m/invasion/overview`),
    leaderboard: (guildId: string, range: InvasionLeaderboardRange) =>
      apiCall<InvasionLeaderboard>(`/guilds/${guildId}/m/invasion/leaderboard?range=${range}`),
    config: (guildId: string) => apiCall<InvasionConfig>(`/guilds/${guildId}/m/invasion/config`),
    players: (
      guildId: string,
      query: { page: number; limit: number; search?: string; type?: InvasionPlayerType; kind?: InvasionSystemKind },
    ) =>
      apiCall<{ players: InvasionPlayer[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/invasion/players?page=${query.page}&limit=${query.limit}${query.search ? `&search=${encodeURIComponent(query.search)}` : ''}${query.type ? `&type=${query.type}` : ''}${query.kind ? `&kind=${query.kind}` : ''}`,
      ),
    addSystemPlayer: (
      guildId: string,
      input: {
        name: string;
        level: number;
        system_meta?: InvasionSystemMetaInput;
      },
    ) => apiCall<InvasionPlayer>(`/guilds/${guildId}/m/invasion/players`, 'POST', input),
    updateSystemPlayer: (
      guildId: string,
      id: string,
      input: {
        name: string;
        level: number;
        system_meta?: InvasionSystemMetaInput;
      },
    ) => apiCall<InvasionPlayer>(`/guilds/${guildId}/m/invasion/players/${id}`, 'PUT', input),
    systemRanks: (guildId: string) => apiCall<{ ranks: InvasionSystemRank[] }>(`/guilds/${guildId}/m/invasion/players/meta/system-ranks`),
    createSystemRank: (guildId: string, input: InvasionSystemRankInput) =>
      apiCall<InvasionSystemRank>(`/guilds/${guildId}/m/invasion/players/meta/system-ranks`, 'POST', input),
    updateSystemRank: (guildId: string, id: string, input: InvasionSystemRankInput) =>
      apiCall<InvasionSystemRank>(`/guilds/${guildId}/m/invasion/players/meta/system-ranks/${id}`, 'PUT', input),
    removeSystemRank: (guildId: string, id: string) =>
      apiCall<{ removed: boolean }>(`/guilds/${guildId}/m/invasion/players/meta/system-ranks/${id}`, 'DELETE'),
    removePlayer: (guildId: string, id: string) => apiCall<{ removed: boolean }>(`/guilds/${guildId}/m/invasion/players/${id}`, 'DELETE'),
    playerItems: (guildId: string, id: string, query: { page: number; limit: number; search?: string }) =>
      apiCall<{ items: InvasionPlayerItem[]; total: number }>(
        `/guilds/${guildId}/m/invasion/players/${id}/items?page=${query.page}&limit=${query.limit}${query.search ? `&search=${encodeURIComponent(query.search)}` : ''}`,
      ),
    playerAffinities: (guildId: string, id: string) =>
      apiCall<{ affinities: InvasionPlayerAffinity[] }>(`/guilds/${guildId}/m/invasion/players/${id}/affinities`),
    playerRounds: (guildId: string, id: string, query: { page: number; limit: number }) =>
      apiCall<{ rounds: InvasionPlayerRound[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/invasion/players/${id}/rounds?page=${query.page}&limit=${query.limit}`,
      ),
    adjustPlayerCoins: (guildId: string, id: string, input: { amount: number; reason: string }) =>
      apiCall<InvasionPlayer>(`/guilds/${guildId}/m/invasion/players/${id}/coins`, 'POST', input),
    revokePlayerItem: (
      guildId: string,
      id: string,
      itemId: string,
      input: { quantity: number; reason: string },
      query: { page: number; limit: number; search?: string },
    ) =>
      apiCall<{ items: InvasionPlayerItem[]; total: number }>(
        `/guilds/${guildId}/m/invasion/players/${id}/items/${itemId}?page=${query.page}&limit=${query.limit}${query.search ? `&search=${encodeURIComponent(query.search)}` : ''}`,
        'DELETE',
        input,
      ),
    transactions: (guildId: string, query: { page: number; limit: number; search?: string; type?: InvasionTransactionType }) =>
      apiCall<{ transactions: InvasionTransaction[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/invasion/transactions?page=${query.page}&limit=${query.limit}${query.search ? `&search=${encodeURIComponent(query.search)}` : ''}${query.type ? `&type=${query.type}` : ''}`,
      ),
    rounds: (guildId: string, query: { page: number; limit: number; type?: InvasionRoundType; status?: InvasionRoundStatus }) =>
      apiCall<{ rounds: InvasionRound[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/invasion/rounds?page=${query.page}&limit=${query.limit}${query.type ? `&type=${query.type}` : ''}${query.status ? `&status=${query.status}` : ''}`,
      ),
    stopRound: (guildId: string, id: string) => apiCall<{ number: number }>(`/guilds/${guildId}/m/invasion/rounds/${id}/stop`, 'POST'),
    finalizeRound: (guildId: string, id: string, winnerPlayerId: string | null) =>
      apiCall<{ number: number }>(`/guilds/${guildId}/m/invasion/rounds/${id}/finalize`, 'POST', {
        winner_player_id: winnerPlayerId,
      }),
    locateRound: (guildId: string, id: string, limit: number) =>
      apiCall<{ page: number; index: number }>(`/guilds/${guildId}/m/invasion/rounds/${id}/locate?limit=${limit}`),
    tournament: (guildId: string) => apiCall<{ tournament: InvasionTournament | null }>(`/guilds/${guildId}/m/invasion/rounds/tournament`),
    tournaments: (
      guildId: string,
      query: { page: number; limit: number; status?: InvasionTournamentStatus; stage?: InvasionTournamentStage },
    ) =>
      apiCall<{ tournaments: InvasionTournamentRow[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/invasion/rounds/tournaments?page=${query.page}&limit=${query.limit}${query.status ? `&status=${query.status}` : ''}${query.stage ? `&stage=${query.stage}` : ''}`,
      ),
    tournamentBracket: (guildId: string, id: string) =>
      apiCall<{ tournament: InvasionTournament | null }>(`/guilds/${guildId}/m/invasion/rounds/tournaments/${id}`),
    startTournament: (guildId: string, stage: InvasionTournamentStage, pairs: { first: string; second: string }[], thread?: boolean) =>
      apiCall<{ id: string }>(`/guilds/${guildId}/m/invasion/rounds/tournament`, 'POST', { stage, pairs, thread }),
    advanceTournament: (guildId: string, thread?: boolean) =>
      apiCall<{ advance: InvasionTournamentAdvance }>(`/guilds/${guildId}/m/invasion/rounds/tournament/advance`, 'POST', { thread }),
    setRoundResult: (guildId: string, id: string, winnerPlayerId: string | null) =>
      apiCall<{ number: number }>(`/guilds/${guildId}/m/invasion/rounds/${id}/result`, 'POST', {
        winner_player_id: winnerPlayerId,
      }),
    roundRoster: (guildId: string, id: string, query: { search?: string; status?: InvasionRoundPlayerStatus }) => {
      const params = new URLSearchParams();
      if (query.search) params.set('search', query.search);
      if (query.status) params.set('status', query.status);
      const text = params.toString();
      return apiCall<InvasionRoundRoster>(`/guilds/${guildId}/m/invasion/rounds/${id}/players${text ? `?${text}` : ''}`);
    },
    roundActions: (guildId: string, id: string, query: { page: number; limit: number }) =>
      apiCall<{ actions: InvasionRoundAction[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/invasion/rounds/${id}/actions?page=${query.page}&limit=${query.limit}`,
      ),
    resurrectRoundPlayer: (guildId: string, id: string, playerId: string) =>
      apiCall<{ revived: boolean }>(`/guilds/${guildId}/m/invasion/rounds/${id}/players/${playerId}/resurrect`, 'POST'),
    grantPlayerItem: (
      guildId: string,
      id: string,
      input: { item_id: string; quantity: number; reason?: string },
      query: { page: number; limit: number; search?: string },
    ) =>
      apiCall<{ items: InvasionPlayerItem[]; total: number }>(
        `/guilds/${guildId}/m/invasion/players/${id}/items?page=${query.page}&limit=${query.limit}${query.search ? `&search=${encodeURIComponent(query.search)}` : ''}`,
        'POST',
        input,
      ),
    saveConfig: (guildId: string, patch: Record<string, unknown>) =>
      apiCall<InvasionConfig>(`/guilds/${guildId}/m/invasion/config`, 'PUT', patch),
    itemMeta: (guildId: string) => apiCall<InvasionItemMeta>(`/guilds/${guildId}/m/invasion/items/meta`),
    items: (guildId: string) => apiCall<InvasionItem[]>(`/guilds/${guildId}/m/invasion/items`),
    createItem: (guildId: string, input: InvasionItemInput) => apiCall<InvasionItem>(`/guilds/${guildId}/m/invasion/items`, 'POST', input),
    updateItem: (guildId: string, id: string, input: InvasionItemInput) =>
      apiCall<InvasionItem>(`/guilds/${guildId}/m/invasion/items/${id}`, 'PUT', input),
    removeItem: (guildId: string, id: string) => apiCall<{ removed: boolean }>(`/guilds/${guildId}/m/invasion/items/${id}`, 'DELETE'),
    createRarity: (guildId: string, input: InvasionRarityInput) =>
      apiCall<InvasionRarity>(`/guilds/${guildId}/m/invasion/items/meta/rarities`, 'POST', input),
    updateRarity: (guildId: string, id: string, input: InvasionRarityInput) =>
      apiCall<InvasionRarity>(`/guilds/${guildId}/m/invasion/items/meta/rarities/${id}`, 'PUT', input),
    removeRarity: (guildId: string, id: string) =>
      apiCall<{ removed: boolean }>(`/guilds/${guildId}/m/invasion/items/meta/rarities/${id}`, 'DELETE'),
    /** Applies the rarity's stored stock to every purchasable item of its tier. */
    syncRarityStock: (guildId: string, id: string) =>
      apiCall<{ updated: number }>(`/guilds/${guildId}/m/invasion/items/meta/rarities/${id}/sync`, 'POST'),
    createAffinity: (guildId: string, input: InvasionAffinityInput) =>
      apiCall<InvasionAffinity>(`/guilds/${guildId}/m/invasion/items/meta/affinities`, 'POST', input),
    updateAffinity: (guildId: string, id: string, input: InvasionAffinityInput) =>
      apiCall<InvasionAffinity>(`/guilds/${guildId}/m/invasion/items/meta/affinities/${id}`, 'PUT', input),
    removeAffinity: (guildId: string, id: string) =>
      apiCall<{ removed: boolean }>(`/guilds/${guildId}/m/invasion/items/meta/affinities/${id}`, 'DELETE'),
    /** The one part of a code-defined effect a server owns: the emoji it shows. */
    updateEffectEmoji: (guildId: string, key: string, emoji: Partial<InvasionEmoji>) =>
      apiCall<InvasionItemEffect>(`/guilds/${guildId}/m/invasion/items/meta/effects/${key}/emoji`, 'PUT', emoji),
    uploadEmoji: (guildId: string, input: InvasionEmojiUploadInput) =>
      apiCall<InvasionEmojiUpload>(`/guilds/${guildId}/m/invasion/items/meta/emojis`, 'POST', input),
  },
  bingo: {
    config: (guildId: string) => apiCall<BingoConfig>(`/guilds/${guildId}/m/bingo/config`),
    saveConfig: (guildId: string, patch: Record<string, unknown>) =>
      apiCall<BingoConfig>(`/guilds/${guildId}/m/bingo/config`, 'PUT', patch),
    testRegex: (guildId: string, pattern: string, text: string) =>
      apiCall<{ match: string | null; index: number | null }>(`/guilds/${guildId}/m/bingo/config/test-regex`, 'POST', { pattern, text }),
    rescan: (guildId: string) => apiCall<{ found: number; created: number }>(`/guilds/${guildId}/m/bingo/channel/rescan`, 'POST'),
    rounds: (guildId: string, query: { page: number; limit: number; status?: string }) =>
      apiCall<{ rounds: BingoRound[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/bingo/threads?page=${query.page}&limit=${query.limit}${query.status ? `&status=${query.status}` : ''}`,
      ),
    round: (guildId: string, id: string) => apiCall<{ round: BingoRound; design: BingoDesign }>(`/guilds/${guildId}/m/bingo/threads/${id}`),
    /** The round's board as a base64 PNG, drawn once on the bot and cached for days, so the round view shows
     *  the exact card Discord gets instead of redrawing it. `answered` gives the board with the correct answers. */
    card: (guildId: string, id: string, answered = false) =>
      apiCall<string>(`/guilds/${guildId}/m/bingo/threads/${id}/card${answered ? '?answered=1' : ''}`),
    designs: (guildId: string, query: { page: number; limit: number }) =>
      apiCall<{ designs: BingoDesign[]; pagination: Pagination }>(
        `/guilds/${guildId}/m/bingo/designs?page=${query.page}&limit=${query.limit}`,
      ),
    design: (guildId: string, id: string) => apiCall<BingoDesign>(`/guilds/${guildId}/m/bingo/designs/${id}`),
    createDesign: (guildId: string, body: { board: BingoBoard; round_id: string | null }) =>
      apiCall<BingoDesign & { rescored: number }>(`/guilds/${guildId}/m/bingo/designs`, 'POST', body),
    updateDesign: (guildId: string, id: string, body: { board: BingoBoard; round_id: string | null }) =>
      apiCall<BingoDesign & { rescored: number }>(`/guilds/${guildId}/m/bingo/designs/${id}`, 'PUT', body),
    removeDesign: (guildId: string, id: string) => apiCall<{ removed: boolean }>(`/guilds/${guildId}/m/bingo/designs/${id}`, 'DELETE'),
    saveDesign: (guildId: string, id: string, board: BingoBoard) =>
      apiCall<BingoDesign & { rescored: number }>(`/guilds/${guildId}/m/bingo/threads/${id}/design`, 'PUT', { board }),
    postBoard: (guildId: string, id: string) => apiCall<BingoRound>(`/guilds/${guildId}/m/bingo/threads/${id}/board`, 'POST'),
    answers: (guildId: string, id: string, answers: string) =>
      apiCall<{ rescored: number; closed: boolean }>(`/guilds/${guildId}/m/bingo/threads/${id}/answers`, 'POST', { answers }),
    together: (guildId: string, id: string, mode: BingoTogetherMode) =>
      apiCall<{ granted: number; removed: number }>(`/guilds/${guildId}/m/bingo/threads/${id}/together`, 'POST', { mode }),
    setStatus: (guildId: string, id: string, status: BingoRoundStatus) =>
      apiCall<BingoRound>(`/guilds/${guildId}/m/bingo/threads/${id}`, 'PUT', { status }),
    remove: (guildId: string, id: string) => apiCall<{ removed: boolean }>(`/guilds/${guildId}/m/bingo/threads/${id}`, 'DELETE'),
    entries: (guildId: string, id: string, query: { page: number; limit: number }) =>
      apiCall<BingoEntries>(`/guilds/${guildId}/m/bingo/threads/${id}/entries?page=${query.page}&limit=${query.limit}`),
    exportAnswers: (guildId: string, id: string) =>
      apiCall<{ files: { name: string; data: string }[] }>(`/guilds/${guildId}/m/bingo/threads/${id}/export`, 'POST'),
  },
  auditFilters: (guildId: string) => apiCall<AuditFilters>(`/guilds/${guildId}/audit-logs/filters`),
  dev: {
    login: (username: string, password: string) => apiCall<{ user: DevUser }>('/dev/auth/login', 'POST', { username, password }),
    me: () => apiCall<{ user: DevUser; session: DevSessionInfo }>('/dev/auth/me'),
    logout: () => apiCall<{ success: boolean }>('/dev/auth/logout', 'POST'),
    overview: () => apiCall<DevOverview>('/dev/overview'),
    guilds: (query: DevGuildQuery) => {
      const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit), sort: query.sort });
      if (query.search) params.set('search', query.search);
      if (query.premium !== undefined) params.set('premium', String(query.premium));
      return apiCall<{ guilds: DevGuild[]; pagination: Pagination }>(`/dev/guilds?${params}`);
    },
    setPremium: (guildId: string, patch: { premium?: boolean; premium_until?: string | null }) =>
      apiCall<DevGuild>(`/dev/guilds/${guildId}/premium`, 'PUT', patch),
    audit: (query: { tab: DevAuditTab; page: number; limit: number; search?: string }) => {
      const params = new URLSearchParams({ tab: query.tab, page: String(query.page), limit: String(query.limit) });
      if (query.search) params.set('search', query.search);
      return apiCall<DevAuditResult>(`/dev/audit?${params}`);
    },
  },
};
