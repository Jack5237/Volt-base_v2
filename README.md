# ⚡ Volt-Base

**A Bun-first Discord bot starter template.**

<div align="center">
  <img src="https://img.shields.io/badge/Bun-1.0+-black?style=for-the-badge&logo=bun" alt="Bun v1.0+">
  <img src="https://img.shields.io/badge/Discord.js-14-blue?style=for-the-badge&logo=discord" alt="Discord.js v14">
  <img src="https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript" alt="TypeScript">
</div>

## 📖 Introduction

Volt-Base is a modular, high-performance Discord bot boilerplate designed for **Bun**. It comes pre-configured with hot-reloading, an event/command handler, and a clean project structure to help you build scalable bots instantly.

## 🚀 Getting Started

### Prerequisites

- [Bun](https://bun.sh) installed.

### Installation

To create a new project:

```bash
bun create volt-base@latest
```

This will launch the interactive CLI to set up your bot.

### Running Development

```bash
bun run dev
```

This starts the bot in hot-reload mode. Changes to commands and events will automatically reload!

## 📂 Project Structure

```
├── bot/
│   ├── commands/   # Slash commands
│   ├── events/     # Event listeners
│   ├── prefix/     # Legacy prefix commands (optional)
│   ├── components/ # Button/Modal handlers
│   └── loaders/    # Logic for loading modules
├── config/         # Environment & Constants
└── utils/          # Logger, Hot-reload logic
```

## ✨ Features

- **Hot-Reloading**: Edit commands/events while the bot is running.
- **Pino Logger**: Structured, pretty logging.
- **TypeScript**: Full type safety.
- **Modular Loaders**: Scalable architecture.

## 🤝 Contributing

Contributions are welcome! Pull requests will be reviewed.

---

Made with ❤️ by Volt-Base Team.
