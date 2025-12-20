export const env = {
  TOKEN: process.env.DISCORD_TOKEN || "",
  PREFIX: process.env.PREFIX || "!",
  CLIENT_ID: process.env.CLIENT_ID || "",
};

if (!env.TOKEN) {
  console.warn("WARNING: DISCORD_TOKEN is not set in .env");
}
