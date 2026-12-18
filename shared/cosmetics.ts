/** Cosmetics a skin account can wear. */
export const CAPES = ['none', 'lightning', 'sunset', 'night'] as const;
export type Cape = (typeof CAPES)[number];
export const isCape = (value: unknown): value is Cape => CAPES.includes(value as Cape);

/**
 * Everything an account wears is one small number (`users.look`), to keep the database tiny.
 * The low three bits are the cape; the rest is free for later cosmetics.
 */
export const CAPE_BITS = 7;
export const capeOf = (look: number | null | undefined): Cape => CAPES[(look ?? 0) & CAPE_BITS] ?? 'none';
