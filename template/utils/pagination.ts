/**
 * Reusable button paginator.
 *
 * Given a repliable interaction and an array of EmbedBuilder pages, sends the first
 * page with Prev/Next buttons and swaps pages as the user clicks. Buttons are
 * restricted to the invoking user, disabled on timeout, and edge buttons are
 * disabled at the first/last page.
 *
 * Usage:
 *   await paginate(interaction, [embed1, embed2, embed3]);
 */

import {
  ActionRowBuilder,
  ButtonBuilder,
  type ButtonInteraction,
  ButtonStyle,
  ComponentType,
  type EmbedBuilder,
  type InteractionReplyOptions,
  type Message,
  MessageFlags,
  type RepliableInteraction,
} from "discord.js";
import { logger } from "./logger";

export interface PaginateOptions {
  /** How long (ms) the buttons stay active. Default: 120_000 (2 min). */
  timeout?: number;
  /** Send the message ephemerally. Default: false. */
  ephemeral?: boolean;
}

const PREV_ID = "paginator:prev";
const NEXT_ID = "paginator:next";

function buildRow(page: number, total: number, disabled = false): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(PREV_ID)
      .setLabel("Prev")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || page === 0),
    new ButtonBuilder()
      .setCustomId(NEXT_ID)
      .setLabel("Next")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || page >= total - 1),
  );
}

export async function paginate(
  interaction: RepliableInteraction,
  pages: EmbedBuilder[],
  options: PaginateOptions = {},
): Promise<void> {
  if (pages.length === 0) {
    throw new Error("paginate() requires at least one page.");
  }

  const { timeout = 120_000, ephemeral = false } = options;
  let page = 0;
  const currentPage = (): EmbedBuilder => {
    const embed = pages[page];
    if (!embed) throw new RangeError(`Page ${page} is outside the paginator bounds.`);
    return embed;
  };

  const replyOptions: InteractionReplyOptions = {
    embeds: [currentPage()],
    components: pages.length > 1 ? [buildRow(page, pages.length)] : [],
    ...(ephemeral ? { flags: MessageFlags.Ephemeral } : {}),
  };

  // Support both fresh and already-deferred interactions.
  let message: Message;
  if (interaction.deferred || interaction.replied) {
    message = await interaction.editReply({
      embeds: replyOptions.embeds,
      components: replyOptions.components,
    });
  } else {
    const response = await interaction.reply({ ...replyOptions, withResponse: true });
    const responseMessage = response.resource?.message;
    if (!responseMessage) {
      throw new Error("Discord did not return a message for the paginator reply.");
    }
    message = responseMessage;
  }

  // Single page: nothing to collect.
  if (pages.length <= 1) return;

  const collector = message.createMessageComponentCollector({
    componentType: ComponentType.Button,
    time: timeout,
    filter: (i: ButtonInteraction) =>
      (i.customId === PREV_ID || i.customId === NEXT_ID) && i.user.id === interaction.user.id,
  });

  collector.on("collect", (btn: ButtonInteraction) => {
    if (btn.customId === PREV_ID) page = Math.max(0, page - 1);
    else if (btn.customId === NEXT_ID) page = Math.min(pages.length - 1, page + 1);

    void btn
      .update({
        embeds: [currentPage()],
        components: [buildRow(page, pages.length)],
      })
      .catch((error) => logger.error("Paginator button update failed", error));
  });

  collector.on("end", () => {
    // Disable all buttons once the collector is done. A deleted message is expected cleanup noise.
    void interaction
      .editReply({
        embeds: [currentPage()],
        components: [buildRow(page, pages.length, true)],
      })
      .catch(() => {});
  });
}
