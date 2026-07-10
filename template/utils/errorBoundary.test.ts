import { afterEach, describe, expect, mock, test } from "bun:test";
import type { AutocompleteInteraction, RepliableInteraction } from "discord.js";
import { acknowledgeAutocompleteFailure, respondWithError } from "./errorBoundary";

process.env.LOG_FORMAT = "json";
const originalError = console.error;
afterEach(() => {
  console.error = originalError;
});

function interaction(state: { replied?: boolean; deferred?: boolean } = {}) {
  return {
    id: "interaction-1",
    replied: state.replied ?? false,
    deferred: state.deferred ?? false,
    reply: mock(async () => {}),
    editReply: mock(async () => {}),
    followUp: mock(async () => {}),
  } as unknown as RepliableInteraction & {
    reply: ReturnType<typeof mock>;
    editReply: ReturnType<typeof mock>;
    followUp: ReturnType<typeof mock>;
  };
}

describe("respondWithError", () => {
  test("uses reply for fresh interactions", async () => {
    const value = interaction();
    expect(await respondWithError(value, "safe", { command: "ping" })).toBe(true);
    expect(value.reply).toHaveBeenCalledTimes(1);
  });

  test("uses ephemeral followUp after defer or reply, never editReply", async () => {
    const deferred = interaction({ deferred: true });
    const replied = interaction({ replied: true });
    await respondWithError(deferred, "safe", {});
    await respondWithError(replied, "safe", {});
    // followUp (not editReply) so an error never overwrites a public deferred reply.
    expect(deferred.followUp).toHaveBeenCalledTimes(1);
    expect(deferred.editReply).toHaveBeenCalledTimes(0);
    expect(replied.followUp).toHaveBeenCalledTimes(1);
  });

  test("contains expired-response failures and logs once", async () => {
    const value = interaction();
    value.reply = mock(async () => {
      throw new Error("expired");
    });
    const lines: string[] = [];
    console.error = (...args) => lines.push(args.join(" "));
    expect(await respondWithError(value, "safe", { component: "button" })).toBe(false);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("interaction-1");
  });
});

test("autocomplete failure is explicitly acknowledged and response errors are contained", async () => {
  const respond = mock(async () => {
    throw new Error("expired");
  });
  const lines: string[] = [];
  console.error = (...args) => lines.push(args.join(" "));
  await acknowledgeAutocompleteFailure(
    { id: "auto-1", respond } as unknown as AutocompleteInteraction,
    {
      command: "ping",
    },
  );
  expect(respond).toHaveBeenCalledWith([]);
  expect(lines).toHaveLength(1);
});
