/** Flavor names for villagers, stable per entity id. Presentation only. */

const NAMES = [
  'Aldric',
  'Bertram',
  'Cedric',
  'Edda',
  'Godwin',
  'Hilda',
  'Osric',
  'Rowena',
  'Wulfric',
  'Agnes',
  'Baldwin',
  'Elric',
  'Gisela',
  'Hamond',
  'Ida',
  'Leofric',
  'Matilda',
  'Odo',
  'Sibyl',
  'Tobias',
  'Alaric',
  'Beatrix',
  'Conrad',
  'Duncan',
  'Emma',
  'Frideswide',
  'Geoffrey',
  'Isolde',
  'Jocelyn',
  'Merek',
] as const;

/**
 * Stepping by 7 (coprime with the list length) gives consecutive ids distinct
 * names until the list wraps, so a fresh village has no duplicate names.
 */
export function villagerName(id: number, seed: number): string {
  const index = (((id * 7 + seed * 13) % NAMES.length) + NAMES.length) % NAMES.length;
  return NAMES[index] ?? 'Villager';
}
