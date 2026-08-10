import { formatDateCs as formatOfferDateCs } from "./offerDisplay";

/**
 * Sdílený kompatibilní export pro starší importy `@/lib/formatDateCs`.
 * Implementace zůstává v `offerDisplay`, aby se nerozcházelo formátování dat.
 */
export function formatDateCs(value: unknown): string {
  return formatOfferDateCs(value);
}
