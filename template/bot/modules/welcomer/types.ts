/**
 * Welcomer module configuration schema.
 *
 * A welcomer is inherently per-guild, so options resolve from a JSON file
 * (default `config/welcomer.json`) that deep-merges built-in defaults with an
 * optional `default` block and per-guild overrides. See `config.ts`.
 */

/** A single message payload: plain content and/or an embed. Both support references (`{...}`). */
export interface MessageSpec {
  /** Message content. Supports references. `{card}` in content is ignored (images cannot be inlined). */
  content?: string;
  /** Optional embed. Every string field supports references. */
  embed?: EmbedSpec;
}

/** A configurable embed. Every string field is run through the reference resolver. */
export interface EmbedSpec {
  title?: string;
  description?: string;
  /** Hex color (`#5865F2`) or the reference `{custom.embedColor}`. */
  color?: string;
  /** URL or a reference such as `{user.avatar}` / `{guild.icon}`. */
  thumbnail?: string;
  /** URL, a reference, or `{card}` to embed the generated welcome card. */
  image?: string;
  footer?: string;
  author?: string;
}

/** Styling options for the generated welcome card image. */
export interface WelcomeCardOptions {
  /** Big line rendered on the card. Supports references. Defaults to a greeting. */
  title?: string;
  /** Secondary line rendered under the title. Supports references. */
  subtitle?: string;
  /** Card background color (hex). */
  background?: string;
  /** Accent color used for the avatar ring and title (hex). */
  accent?: string;
  /** Primary text color (hex). */
  textColor?: string;
}

/** Fully-resolved welcomer options for one guild. */
export interface WelcomerOptions {
  /** Master switch. When false the module ignores the guild entirely. */
  enabled: boolean;

  welcomeCardEnabled: boolean;
  welcomeCard: WelcomeCardOptions;

  joinMessageEnabled: boolean;
  /** Snowflake of the channel that receives join messages. */
  joinChannel: string;
  joinMessage: MessageSpec;

  joinDMEnabled: boolean;
  joinDMMessage: MessageSpec;

  /** Roles assigned on join (after screening when `waitForMembershipScreening`). */
  joinRoles: string[];

  /** Defer the join flow until the member accepts membership screening. */
  waitForMembershipScreening: boolean;

  leaveMessageEnabled: boolean;
  leaveChannel: string;
  leaveMessage: MessageSpec;

  kickMessageEnabled: boolean;
  kickChannel: string;
  kickMessage: MessageSpec;

  banMessageEnabled: boolean;
  banChannel: string;
  banMessage: MessageSpec;

  /** User snowflakes that are ignored by every trigger. */
  blockedUsers: string[];

  /** Custom values exposed as references, e.g. `{custom.embedColor}`. */
  custom: {
    embedColor: string;
  };
}

/** On-disk shape of the welcomer config file. */
export interface WelcomerFile {
  /** Applied to every guild before per-guild overrides. */
  default?: DeepPartial<WelcomerOptions>;
  /** Per-guild overrides keyed by guild snowflake. */
  guilds?: Record<string, DeepPartial<WelcomerOptions>>;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};
