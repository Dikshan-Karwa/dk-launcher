/**
 * The two buttons under the Discord status. The links are public and live in game.config.json.
 * A link that is empty or is not a plain https address is left out, and with no valid link there
 * are no buttons at all. Discord allows at most two, a label up to 32 characters and a link up
 * to 512.
 */
export function statusButtons(links: { website?: string; server?: string } | undefined): { label: string; url: string }[] {
  const wanted: [string, string | undefined][] = [
    ['Website', links?.website],
    ['Discord Server', links?.server],
  ];
  const buttons: { label: string; url: string }[] = [];
  for (const [label, raw] of wanted) {
    const url = (raw ?? '').trim();
    if (!url || url.length > 512) continue;
    try {
      if (new URL(url).protocol === 'https:') buttons.push({ label, url });
    } catch {
      // Not an address: no button.
    }
  }
  return buttons;
}
