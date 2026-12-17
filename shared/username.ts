/** Minecraft-style names: 3 to 16 characters of A-Z, a-z, 0-9 and _. */
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

export function usernameError(name: string): string | null {
  if (name.length < 3) return 'Use at least 3 characters.';
  if (name.length > 16) return 'Use 16 characters or fewer.';
  if (!USERNAME_PATTERN.test(name)) return 'Use only letters, numbers and _.';
  return null;
}

/** Names are unique ignoring case. */
export function usernameKey(name: string): string {
  return name.toLowerCase();
}
