# DK Launcher

A launcher for **Minecraft: Java Edition** on Windows. Separate instances, one-click Fabric mods
from Modrinth, performance presets, and our own in-game mod with 47 switchable mods.

**NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.**

- Website and download: https://dk-launcher.pages.dev
- Community: https://discord.gg/95zKzddQXt
- Made by **Dikshan Karwa**, founder and developer.

This is an early build (0.1.x). Expect rough edges, and tell us what you find on Discord.

## What it does

- **Instances.** Keep separate game setups, each with its own Minecraft version, memory limit, mods
  and mode (Balanced, Max FPS, or No mods). Vanilla or Fabric, any release.
- **Mods.** Installs performance mods from [Modrinth](https://modrinth.com) when you press Play,
  checked against their published hashes. Third-party mods are downloaded, never bundled; only our
  own mod ships inside the launcher.
- **Our in-game mod** (`mod/`, Fabric, Minecraft 1.19 to 26.4.1): a title screen, a mod menu
  (Right Shift), a HUD editor, and 47 switchable mods (44 on 26.x) such as FPS, Coordinates,
  Keystrokes, Zoom, Freelook, Waypoints and Quick Messages. Every mod has its own switch because
  some servers do not allow some of them.
- **Discord status** (optional), tray icon, start with Windows, parallel downloads, and automatic
  updates of the launcher itself.
- **Game files** come only from Mojang's own servers. So does Java, when the game is started
  directly and you have not chosen a Java that fits the version.

## How playing works

DK Launcher prepares the game files, Fabric, mods and settings. Then it either hands over to the
official Minecraft Launcher (you sign in there), or, if you switch on **Offline mode** in Settings,
starts the game directly with a name you choose. Offline mode does not check that you own the game;
online servers make their own checks.

## Downloads and updates

Installers are published on this project's [releases repository](https://github.com/Dikshan-Karwa/dk-launcher-releases/releases)
and served from `https://dk-launcher-download.dk-launcher-skins.workers.dev/` (the Worker in
`download/`). The installer is not code-signed yet, so Windows SmartScreen may warn: choose
**More info**, then **Run anyway**.

## Build it yourself

You need Windows, Node.js 24 and Git. For the mod you also need Java 21, or Java 25 for
Minecraft 26.x and for building every version at once.

```powershell
cd launcher
npm install
node node_modules/electron/install.js   # fetches Electron's program files
npm run dev        # run with live reload
npm test           # unit tests
npm run typecheck
npm run e2e        # builds and clicks through the real app with an empty data folder
npm run dist       # builds the Windows installer into launcher/release/
```

The mod is built with Gradle in `mod/`: `.\gradlew build` for the default version, or
`mod\build-all.ps1` for every supported version (it writes the jars into `launcher/resources/mods`).
If your own Gradle settings pin an older Java, set `DK_JDK25` to your Java 25 folder first.
`runClient -Pselftest` runs a self-test in the developer game.

Steps for publishing a release are in [`docs/release.md`](docs/release.md). What the launcher
sends over the network is described in [`docs/privacy.md`](docs/privacy.md).

## Layout

```
launcher/   Electron + TypeScript + React app (main, preload, renderer)
mod/        our Fabric mod
shared/     small checks shared by the launcher
download/   Cloudflare Worker that serves the installer and update files
website/    the project website (plain static files)
docs/       release steps, privacy note, design files
game.config.json   Minecraft version, Fabric loader and mod list
```

Some features (DK skin accounts) rely on a hosted service whose code is not part of this
repository, so they cannot be run from a copy of it.

## License

The source code is licensed under the **GNU General Public License, version 3** (see
[`LICENSE`](LICENSE)). Copyright (C) 2026 Dikshan Karwa.

The name "DK Launcher", the logo and the artwork (in `docs/design`, `website/assets`,
`launcher/resources`, and the pictures inside `mod/`) are **not** covered by the GPL. They are
all rights reserved: if you make your own version, give it your own name and pictures.

Minecraft is a trademark of Mojang Synergies AB, a Microsoft company. This project does not
include any Mojang artwork.

## Code signing policy

Releases are not code-signed yet. We are applying to SignPath Foundation. Once accepted: free code
signing provided by [SignPath.io](https://signpath.io), certificate by
[SignPath Foundation](https://signpath.org).

- Committers and reviewers: [Dikshan Karwa](https://github.com/Dikshan-Karwa)
- Approvers: [Dikshan Karwa](https://github.com/Dikshan-Karwa)
- Privacy policy: [privacy note](https://dk-launcher.pages.dev/privacy.html)
- Full policy: https://dk-launcher.pages.dev/code-signing.html
