# Releasing

## Build the installer
In `launcher`:
```powershell
npm run dist
```
The installer is `launcher/release/DK-Launcher-Setup-<version>.exe`.

If GitHub downloads crawl, set `ELECTRON_BUILDER_BINARIES_MIRROR` to
`https://npmmirror.com/mirrors/electron-builder-binaries/` first. electron-builder checks
each tool against a known checksum.

## Before the first public release
- **Code signing.** The installer is unsigned. Windows SmartScreen and antivirus tools will
  warn players or hold the file while they scan it. A signing certificate costs money.
- **Contact email** in `docs/privacy.md` (required by the Minecraft usage guidelines).
- **Artwork and mod.** Rebuild the mod for every version with `mod/build-all.ps1`.

## Auto-update (built, first release not tested)
The installed launcher checks our download address 20 seconds after it starts and then every 6
hours, downloads the update quietly, and installs it when the player restarts or quits (Settings,
About and updates has a Restart to update button). Copies run from source never update.

The download address is a Cloudflare Worker (`download/`, live at
`https://dk-launcher-download.dk-launcher-skins.workers.dev/`). It serves the files of the newest
GitHub release, and Cloudflare keeps a copy near each player: about 11 MB/s on the owner's PC,
against 0.7 MB/s straight from GitHub (measured 2026-12-17). The releases still live in the
public repository `Dikshan-Karwa/dk-launcher-releases`; it holds installers only, never source
code. Copies of 0.1.0 check GitHub directly (that is how they were built); 0.1.1 and later use
the download address (`build.publish` in `launcher/package.json`). If the Worker changes:
`npm test` in `download/`, then `npm run deploy` there.

To publish a new version:
1. Raise `version` in `launcher/package.json` (for example 0.1.0 to 0.1.1).
2. In `launcher`: `npm run dist`.
3. On GitHub, make a new release in that repository, tagged `v0.1.1` (the same number). Nothing
   else to do for the download address: it reads the newest release by itself (`latest.yml` is
   kept for 5 minutes, installers for a day).
4. Drag these three files from `launcher/release/` into it, then press Publish release:
   `DK-Launcher-Setup-0.1.1.exe`, `DK-Launcher-Setup-0.1.1.exe.blockmap` and `latest.yml`.
   Leave "pre-release" unticked. Without `latest.yml` nobody is offered the update.

After publishing, the download address can show the old `latest.yml` for up to about 10 minutes.
Installers are unsigned, so Windows SmartScreen warns on each new version. Real updates between
published releases have worked (0.1.0 to 0.1.1, then to 0.1.2). Files over 10 MB cannot be sent
through the browser tool, so the upload is done by hand.
