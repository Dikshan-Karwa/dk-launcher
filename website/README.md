# DK Launcher website

The public website for DK Launcher. Plain files: no build step, no npm, nothing to install.

## What is in this folder

- `index.html` - the main page
- `owner.html` - the About / founder page
- `privacy.html` - the privacy note (same facts as `docs/privacy.md`)
- `code-signing.html` - the code signing policy (SignPath asks for it)
- `404.html` - shown when a page does not exist
- `assets/css/site.css` - all the styling
- `assets/js/site.js` - the small animations and the interactive parts
- `assets/img/` - logo, artwork and the picture shown when the link is shared (`og.jpg`)
- `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png` - browser tab icons
- `_headers` - security and cache settings that Cloudflare Pages reads by itself

## See it on your own PC

1. Open PowerShell.
2. Run: `python -m http.server 8765 --directory "D:\MyMade\Projects\DKLauncher\DK_Launcher\website"`
3. Open `http://localhost:8765` in your browser.
4. Press Ctrl+C in PowerShell to stop it.

(Opening `index.html` by double-clicking also mostly works, but a local server is closer to the real site.)

## Put it online (Cloudflare Pages)

Upload this whole `website` folder as a Pages project ("Upload assets", no build command,
no framework). Upload the folder's contents so `index.html` is at the top level.

## When things change

- When the first download exists: in `index.html`, replace the two disabled
  "Download for Windows / Coming soon" buttons with a real link, and update the FAQ
  "When can I download it?" and the Status section.
- Keep the disclaimer in the footer and near the top of the main page.
- Don't add scripts, fonts or images from other websites: the `_headers` file blocks them,
  and the site promises it loads nothing from other sites.
