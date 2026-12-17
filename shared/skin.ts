/** Checks a skin file before the launcher keeps or uploads it. No DOM or Node APIs. */
export const MAX_SKIN_BYTES = 64 * 1024;

export type SkinModel = 'classic' | 'slim';

export type SkinCheck =
  | { ok: true; width: 64; height: 64 | 32 }
  | { ok: false; reason: string };

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function uint32(bytes: Uint8Array, at: number): number {
  return ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
}

function chunkType(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(...bytes.subarray(at, at + 4));
}

export function checkSkinPng(bytes: Uint8Array): SkinCheck {
  if (bytes.length > MAX_SKIN_BYTES) {
    return { ok: false, reason: `The file is too big. Skins must be under ${MAX_SKIN_BYTES / 1024} KB.` };
  }
  const notPng: SkinCheck = { ok: false, reason: 'That file is not a PNG image.' };
  if (bytes.length < 45 || SIGNATURE.some((value, i) => bytes[i] !== value)) return notPng;
  if (uint32(bytes, 8) !== 13 || chunkType(bytes, 12) !== 'IHDR') return notPng;

  const width = uint32(bytes, 16);
  const height = uint32(bytes, 20);
  if (width !== 64 || (height !== 64 && height !== 32)) {
    return { ok: false, reason: `A skin must be 64x64 or 64x32 pixels. This one is ${width}x${height}.` };
  }

  // Walk the chunks so a cut-off or padded file is rejected.
  let at = 8;
  let hasPixels = false;
  while (at + 12 <= bytes.length) {
    const length = uint32(bytes, at);
    const type = chunkType(bytes, at + 4);
    const next = at + 12 + length;
    if (next > bytes.length) break;
    if (type === 'IDAT') hasPixels = true;
    if (type === 'IEND') {
      if (hasPixels && next === bytes.length) return { ok: true, width: 64, height };
      break;
    }
    at = next;
  }
  return { ok: false, reason: 'The PNG file is damaged or incomplete.' };
}
