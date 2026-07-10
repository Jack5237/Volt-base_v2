/**
 * Small embed factory built on discord.js EmbedBuilder.
 * Uses the shared brand color from config/constants.
 */

import { EmbedBuilder } from "discord.js";
import { CONSTANTS } from "../config/constants";

/** Common status colors. Falls back to the brand color from constants. */
export const EMBED_COLORS = {
  base: CONSTANTS.COLOR,
  success: 0x57f287, // Discord green
  error: 0xed4245, // Discord red
  warning: 0xfee75c, // Discord yellow
} as const;

/** A blank embed pre-set with the brand color and a timestamp. */
export function baseEmbed(): EmbedBuilder {
  return new EmbedBuilder().setColor(EMBED_COLORS.base).setTimestamp();
}

/** Green success embed. */
export function successEmbed(message: string, title = "Success"): EmbedBuilder {
  return baseEmbed().setColor(EMBED_COLORS.success).setTitle(title).setDescription(message);
}

/** Red error embed. */
export function errorEmbed(message: string, title = "Error"): EmbedBuilder {
  return baseEmbed().setColor(EMBED_COLORS.error).setTitle(title).setDescription(message);
}

/** Yellow warning embed. */
export function warningEmbed(message: string, title = "Warning"): EmbedBuilder {
  return baseEmbed().setColor(EMBED_COLORS.warning).setTitle(title).setDescription(message);
}
