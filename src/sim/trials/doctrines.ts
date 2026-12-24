/**
 * The doctrines the trials compare (sim/trials/trial.ts). Each defense is one idea of how a town
 * should place and man its defenses; each attack is one idea of how an enemy should strike. The
 * batch runner plays every defense against every attack over many seeds (random bearings, band
 * sizes and make-up, timings, a turned layout), so what comes out on top does so in general,
 * not against one lucky draw.
 *
 * Grouped so each question has a clean comparison (only one thing changes between neighbours).
 */
import type { AttackDoctrine, DefenseDoctrine } from './trial';

const base: Omit<DefenseDoctrine, 'id' | 'name'> = {
  layout: 'compact',
  wall: 'fence',
  trenches: 'none',
  towers: { count: 2, at: 'gates' },
  army: 'reserve',
  guardRadius: 18,
};

export const DEFENSES: readonly DefenseDoctrine[] = [
  // Baselines: nothing but the army; the army and a fence.
  { ...base, id: 'open-reserve', name: 'Open town, reserve', wall: 'none', towers: { count: 0, at: 'ring' } },
  { ...base, id: 'fence-reserve', name: 'Fence, reserve', towers: { count: 0, at: 'gates' } },
  // Walls: fence vs palisade (same towers and army).
  { ...base, id: 'fence-towers', name: 'Fence, 2 gate towers' },
  { ...base, id: 'palisade-towers', name: 'Palisade, 2 gate towers', wall: 'palisade' },
  // Towers: where and how many.
  {
    ...base,
    id: 'palisade-corners4',
    name: 'Palisade, 4 corner towers',
    wall: 'palisade',
    towers: { count: 4, at: 'corners' },
  },
  {
    ...base,
    id: 'palisade-gates4',
    name: 'Palisade, 4 gate towers',
    wall: 'palisade',
    towers: { count: 4, at: 'gates' },
  },
  {
    ...base,
    id: 'open-ring4',
    name: 'Open town, 4 towers on a ring',
    wall: 'none',
    towers: { count: 4, at: 'ring' },
  },
  // Trenches: all round vs one guessed side.
  {
    ...base,
    id: 'palisade-trench-all',
    name: 'Palisade, towers, trenches all round',
    wall: 'palisade',
    trenches: 'all',
  },
  {
    ...base,
    id: 'palisade-trench-guess',
    name: 'Palisade, towers, trench on a guessed side',
    wall: 'palisade',
    trenches: 'guess',
  },
  // The army: where it stands.
  {
    ...base,
    id: 'palisade-gates-army',
    name: 'Palisade, towers, army at the gates',
    wall: 'palisade',
    army: 'gates',
  },
  {
    ...base,
    id: 'palisade-patrol',
    name: 'Palisade, towers, army walking the wall',
    wall: 'palisade',
    army: 'patrol',
  },
  {
    ...base,
    id: 'palisade-split',
    name: 'Palisade, towers, army split (hall + gates)',
    wall: 'palisade',
    army: 'split',
  },
  {
    ...base,
    id: 'palisade-long-reach',
    name: 'Palisade, towers, reserve with long reach',
    wall: 'palisade',
    guardRadius: 30,
  },
  // Layout: spread out (more to wall, more to cover).
  {
    ...base,
    id: 'spread-palisade',
    name: 'Spread town, palisade, towers',
    layout: 'spread',
    wall: 'palisade',
  },
];

export const ATTACKS: readonly AttackDoctrine[] = [
  { id: 'single', name: 'One band, random side', prongs: 1, stagger: 0, aim: 'random' },
  { id: 'pincer', name: 'Two bands at once, random sides', prongs: 2, stagger: 0, aim: 'random' },
  { id: 'waves', name: 'Three bands a minute apart', prongs: 3, stagger: 60, aim: 'random' },
  { id: 'weakest', name: 'One band at the worst-covered side', prongs: 1, stagger: 0, aim: 'weakest' },
];

export function defenseById(id: string): DefenseDoctrine | undefined {
  return DEFENSES.find((d) => d.id === id);
}

export function attackById(id: string): AttackDoctrine | undefined {
  return ATTACKS.find((a) => a.id === id);
}
