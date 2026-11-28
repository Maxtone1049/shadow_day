import "server-only";
import { env } from "./env";
import { parseKeyRing, encryptField, decryptField, blindIndex, type KeyRing } from "@/lib/core/fieldcrypto";

let ring: KeyRing | null = null;
function keyRing(): KeyRing {
  if (!ring) ring = parseKeyRing(env().FIELD_ENCRYPTION_KEYS);
  return ring;
}

export const seal = (plain: string) => encryptField(keyRing(), plain);
export const unseal = (sealed: string) => decryptField(keyRing(), sealed);
export const lookupIndex = (value: string) => blindIndex(env().BLIND_INDEX_SECRET, value);
