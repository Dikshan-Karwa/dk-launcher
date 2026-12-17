/**
 * The UUID an offline-mode server gives a name: Java's
 * UUID.nameUUIDFromBytes(("OfflinePlayer:" + name).getBytes(UTF_8)).
 * It is only an identifier. It proves nothing about who owns the name.
 */
import { createHash } from 'node:crypto';
import { usernameError } from '../../../../shared/username';

export function offlineUuid(name: string): string {
  const problem = usernameError(name);
  if (problem) throw new Error(problem);
  const bytes = createHash('md5').update(`OfflinePlayer:${name}`, 'utf8').digest();
  bytes[6] = (bytes[6]! & 0x0f) | 0x30; // version 3
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // IETF variant
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
