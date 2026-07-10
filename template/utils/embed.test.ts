import { describe, expect, test } from "bun:test";
import { CONSTANTS } from "../config/constants";
import { baseEmbed, EMBED_COLORS, errorEmbed, successEmbed, warningEmbed } from "./embed";

describe("embed factory", () => {
  test("baseEmbed uses the brand color and sets a timestamp", () => {
    const data = baseEmbed().toJSON();
    expect(data.color).toBe(CONSTANTS.COLOR);
    expect(data.timestamp).toBeDefined();
  });

  test("successEmbed / errorEmbed / warningEmbed set color, title, and description", () => {
    const cases = [
      { build: successEmbed, color: EMBED_COLORS.success, defaultTitle: "Success" },
      { build: errorEmbed, color: EMBED_COLORS.error, defaultTitle: "Error" },
      { build: warningEmbed, color: EMBED_COLORS.warning, defaultTitle: "Warning" },
    ] as const;

    for (const { build, color, defaultTitle } of cases) {
      const data = build("hello").toJSON();
      expect(data.color).toBe(color);
      expect(data.title).toBe(defaultTitle);
      expect(data.description).toBe("hello");
    }
  });

  test("a custom title overrides the default", () => {
    expect(successEmbed("done", "Deployed").toJSON().title).toBe("Deployed");
  });
});
