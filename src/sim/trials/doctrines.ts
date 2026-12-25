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
  wall: 'palisade',
  trenches: 'none',
  towers: { count: 4, at: 'gates' },
  army: 'reserve',
  guardRadius: 18,
  rally: 'off',
  alarm: 'near',
  scouts: 0,
  towerCrew: 2,
  roads: false,
};

/**
 * Round 2 (user, 2026-12-25: "soldiers stand and go on patrols and when attacked all go to
 * defend… more options, randomize placement of soldiers and roads… the score by least damage…
 * placement of ranged on watchtowers, scouts… the AI should play the game while it simulates").
 * Round 1's best town (palisade, four towers by the gates, one reserve) is the baseline; each
 * doctrine changes one thing on it, or a few together at the end. In every trial the town's AI
 * gathers and builds while it is attacked, and the bell sends villagers in.
 */
export const DEFENSES: readonly DefenseDoctrine[] = [
  { ...base, id: 'baseline', name: 'Round 1 best: palisade, 4 gate towers, reserve' },
  // The call to arms: how much does sending everyone help, and with what warning.
  { ...base, id: 'rally', name: 'Call to arms: muster on the threatened side', rally: 'muster' },
  { ...base, id: 'rally-charge', name: 'Call to arms: charge the enemy', rally: 'charge' },
  { ...base, id: 'rally-far', name: 'Call to arms, bell listens far', rally: 'muster', alarm: 'far' },
  {
    ...base,
    id: 'rally-scouts2',
    name: 'Call to arms, 2 lookout scouts',
    rally: 'muster',
    alarm: 'far',
    scouts: 2,
  },
  {
    ...base,
    id: 'rally-scouts4',
    name: 'Call to arms, 4 lookout scouts',
    rally: 'muster',
    alarm: 'far',
    scouts: 4,
  },
  { ...base, id: 'rally-roads', name: 'Call to arms, roads to the gates', rally: 'muster', roads: true },
  // Where the soldiers stand when it rings.
  { ...base, id: 'posts', name: 'Pairs on scattered posts, no call', army: 'posts' },
  {
    ...base,
    id: 'posts-rally',
    name: 'Pairs on scattered posts, call to arms',
    army: 'posts',
    rally: 'muster',
  },
  { ...base, id: 'gates-rally', name: 'Army at the gates, call to arms', army: 'gates', rally: 'muster' },
  {
    ...base,
    id: 'patrol-rally',
    name: 'Army walking the wall, call to arms',
    army: 'patrol',
    rally: 'muster',
  },
  {
    ...base,
    id: 'gatespatrol-rally',
    name: 'Half at the gates, half on patrol, call to arms',
    army: 'gatesPatrol',
    rally: 'muster',
  },
  {
    ...base,
    id: 'split-rally',
    name: 'Half at the hall, half at the gates, call to arms',
    army: 'split',
    rally: 'muster',
  },
  // Slingers on the towers.
  { ...base, id: 'crew0-rally', name: 'Empty towers, call to arms', towerCrew: 0, rally: 'muster' },
  { ...base, id: 'crew3-rally', name: '3 slingers a tower, call to arms', towerCrew: 3, rally: 'muster' },
  // Everything together, and cheaper towns.
  {
    ...base,
    id: 'everything',
    name: 'All of it: call, far bell, 2 scouts, roads, trenches, 3 a tower',
    rally: 'muster',
    alarm: 'far',
    scouts: 2,
    roads: true,
    trenches: 'all',
    towerCrew: 3,
  },
  {
    ...base,
    id: 'fence-cheap',
    name: 'Fence, 2 gate towers, call, 2 scouts, roads',
    wall: 'fence',
    towers: { count: 2, at: 'gates' },
    rally: 'muster',
    alarm: 'far',
    scouts: 2,
    roads: true,
  },
  {
    ...base,
    id: 'open-scouts',
    name: 'No wall, 4 towers round, call, far bell, 4 scouts',
    wall: 'none',
    towers: { count: 4, at: 'ring' },
    rally: 'muster',
    alarm: 'far',
    scouts: 4,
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
