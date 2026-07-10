import { describe, expect, mock, test } from "bun:test";
import { EventEmitter } from "node:events";
import type { ButtonInteraction, EmbedBuilder, Message, RepliableInteraction } from "discord.js";
import { paginate } from "./pagination";

class Collector extends EventEmitter {}

function page(name: string): EmbedBuilder {
  return { data: { title: name } } as unknown as EmbedBuilder;
}

function setup(options: { deferred?: boolean; editFailsAfterReply?: boolean } = {}) {
  const collector = new Collector();
  let collectorOptions: Record<string, unknown> | undefined;
  const message = {
    createMessageComponentCollector: mock((value: Record<string, unknown>) => {
      collectorOptions = value;
      return collector;
    }),
  } as unknown as Message;
  let edits = 0;
  const editReply = mock(async (_value: unknown) => {
    edits += 1;
    if (options.editFailsAfterReply && edits > 1) throw new Error("deleted");
    return message;
  });
  const reply = mock(async (_value: unknown) => ({ resource: { message } }));
  const interaction = {
    user: { id: "owner" },
    deferred: options.deferred ?? false,
    replied: false,
    reply,
    editReply,
  } as unknown as RepliableInteraction;
  return {
    collector,
    get collectorOptions() {
      return collectorOptions;
    },
    editReply,
    interaction,
    message,
    reply,
  };
}

function button(customId: string, userId = "owner") {
  return {
    customId,
    user: { id: userId },
    update: mock(async (_value: unknown) => {}),
  } as unknown as ButtonInteraction & { update: ReturnType<typeof mock> };
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("paginate", () => {
  test("rejects an empty page list", async () => {
    const value = setup();
    await expect(paginate(value.interaction, [])).rejects.toThrow(/at least one page/);
  });

  test("throws when Discord returns no message for a fresh reply", async () => {
    const interaction = {
      user: { id: "owner" },
      deferred: false,
      replied: false,
      reply: mock(async () => ({ resource: undefined })),
      editReply: mock(async () => ({}) as Message),
    } as unknown as RepliableInteraction;
    await expect(paginate(interaction, [page("one"), page("two")])).rejects.toThrow(
      /did not return a message/,
    );
  });

  test("sends a single page without creating a collector", async () => {
    const value = setup();
    const only = page("only");
    await paginate(value.interaction, [only], { ephemeral: true });
    expect(value.reply).toHaveBeenCalledTimes(1);
    expect(value.message.createMessageComponentCollector).not.toHaveBeenCalled();
    const sent = value.reply.mock.calls[0]?.[0] as {
      embeds: EmbedBuilder[];
      components: unknown[];
    };
    expect(sent.embeds).toEqual([only]);
    expect(sent.components).toEqual([]);
  });

  test("supports deferred interactions and configures timeout and owner filtering", async () => {
    const value = setup({ deferred: true });
    await paginate(value.interaction, [page("one"), page("two")], { timeout: 4321 });
    expect(value.editReply).toHaveBeenCalledTimes(1);
    expect(value.reply).not.toHaveBeenCalled();
    const collectorOptions = value.collectorOptions as {
      time: number;
      filter: (candidate: ButtonInteraction) => boolean;
    };
    expect(collectorOptions.time).toBe(4321);
    expect(collectorOptions.filter(button("paginator:next"))).toBe(true);
    expect(collectorOptions.filter(button("paginator:next", "intruder"))).toBe(false);
    expect(collectorOptions.filter(button("unrelated"))).toBe(false);
  });

  test("moves between pages and disables controls when collection ends", async () => {
    const value = setup();
    const secondPage = page("two");
    const pages = [page("one"), secondPage];
    await paginate(value.interaction, pages);
    const next = button("paginator:next");
    value.collector.emit("collect", next);
    await flush();
    expect(next.update).toHaveBeenCalledTimes(1);
    const update = next.update.mock.calls[0]?.[0] as { embeds: EmbedBuilder[] };
    expect(update.embeds).toEqual([secondPage]);

    value.collector.emit("end");
    await flush();
    expect(value.editReply).toHaveBeenCalledTimes(1);
    const finalEdit = value.editReply.mock.calls[0]?.[0] as {
      components: Array<{ toJSON(): { components: Array<{ disabled: boolean }> } }>;
    };
    expect(finalEdit.components[0]?.toJSON().components.every((item) => item.disabled)).toBe(true);
  });

  test("contains cleanup failure when the message was deleted", async () => {
    const value = setup({ deferred: true, editFailsAfterReply: true });
    await paginate(value.interaction, [page("one"), page("two")]);
    value.collector.emit("end");
    await flush();
    expect(value.editReply).toHaveBeenCalledTimes(2);
  });

  test("maintains independent state across concurrent paginators", async () => {
    const first = setup();
    const second = setup();
    const firstSecondPage = page("first-2");
    const secondSecondPage = page("second-2");
    const firstPages = [page("first-1"), firstSecondPage];
    const secondPages = [page("second-1"), secondSecondPage];
    await Promise.all([
      paginate(first.interaction, firstPages),
      paginate(second.interaction, secondPages),
    ]);
    const firstNext = button("paginator:next");
    const secondNext = button("paginator:next");
    first.collector.emit("collect", firstNext);
    second.collector.emit("collect", secondNext);
    await flush();
    const firstUpdate = firstNext.update.mock.calls[0]?.[0] as { embeds: EmbedBuilder[] };
    const secondUpdate = secondNext.update.mock.calls[0]?.[0] as { embeds: EmbedBuilder[] };
    expect(firstUpdate.embeds).toEqual([firstSecondPage]);
    expect(secondUpdate.embeds).toEqual([secondSecondPage]);
  });
});
