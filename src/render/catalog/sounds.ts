/**
 * Music and place sounds as Design Lab options (user, 2026-12-26: "any added music and stuff
 * please put also in design lab"). Data only: ui/music.ts plays a set's tracks by mood (the game
 * switches to war music when fighting comes, and plays a victory or a defeat), ui/ambience.ts
 * synthesizes the sounds of the place the camera is close to. Every track is CC0 (OpenGameArt;
 * credits in public/music/CREDITS.md).
 */
import { ConeGeometry, CylinderGeometry, type Object3D, SphereGeometry, TorusGeometry } from 'three';
import { GOLD, IRON, Kit, TIMBER, TIMBER_DARK } from './levelKit';
import type { VariantMeta } from './types';

export type Mood = 'peace' | 'war' | 'victory' | 'defeat';

export interface MusicSet extends VariantMeta {
  /** Tracks (paths under public/) per mood; peace and war loop through theirs, the others play once. */
  readonly tracks: Readonly<Record<Mood, readonly string[]>>;
  /** A little stand of instruments for the lab card. */
  build(): Object3D;
}

/** How busy and loud the places sound (0 = silent). */
export interface PlaceSoundStyle extends VariantMeta {
  readonly volume: number;
  /** How often each place's sounds come (1 = as designed). */
  readonly busy: number;
  /** Birds in the woods and the crowd's murmur under the work sounds. */
  readonly beds: boolean;
  build(): Object3D;
}

const PEACE = ['music/The_Old_Tower_Inn.mp3', 'music/The_Bards_Tale.mp3', 'music/Kings_Feast_0.mp3'];

/** A drum, a horn and a lute on a stand (the music cards' picture). */
function instruments(war: boolean): Object3D {
  const k = new Kit();
  k.box(1.8, 0.08, 1.0, TIMBER_DARK, 0, 0.04, 0);
  k.add(new CylinderGeometry(0.35, 0.35, 0.5, 14), war ? 0x8a2a22 : 0xb08a58, [-0.5, 0.33, 0]);
  k.add(new CylinderGeometry(0.36, 0.36, 0.04, 14), 0xe8dcc0, [-0.5, 0.6, 0]);
  for (const s of [-1, 1]) k.box(0.03, 0.4, 0.03, TIMBER, -0.5 + s * 0.12, 0.85, 0.1, [0.3, 0, s * 0.3]);
  // The lute: a round body and a neck.
  k.add(new SphereGeometry(0.25, 10, 8), TIMBER, [0.35, 0.3, 0.05]);
  k.box(0.08, 0.06, 0.65, TIMBER_DARK, 0.35, 0.36, -0.45, [0.15, 0, 0]);
  // A horn.
  k.add(
    new TorusGeometry(0.2, 0.04, 6, 14, Math.PI * 1.3),
    war ? IRON : GOLD,
    [0.6, 0.55, 0.35],
    [Math.PI / 2, 0, 0],
  );
  k.add(new ConeGeometry(0.08, 0.18, 8), war ? IRON : GOLD, [0.8, 0.5, 0.35], [0, 0, Math.PI / 2]);
  return k.mesh();
}

export const MUSIC_SETS: readonly MusicSet[] = [
  {
    id: 'minstrels',
    name: 'Minstrels',
    description:
      'RandomMind’s medieval pieces throughout: the three calm tavern tunes in peace (The Old Tower Inn, The Bard’s Tale, King’s Feast), his Battle when fighting comes near your town, his Victory and Defeat themes at the end. One hand, one sound.',
    round: 1,
    tracks: {
      peace: PEACE,
      war: ['music/Battle.mp3'],
      victory: ['music/Victory.mp3'],
      defeat: ['music/Defeat.mp3'],
    },
    build: () => instruments(false),
  },
  {
    id: 'minstrels-war-drums',
    name: 'Minstrels and War Drums',
    description:
      'The same calm tunes in peace, but war brings Spring Spring’s orchestral War Theme: drums and timpani, heavier than the minstrels. Victory and defeat as Minstrels.',
    round: 1,
    tracks: {
      peace: PEACE,
      war: ['music/War_Theme.ogg'],
      victory: ['music/Victory.mp3'],
      defeat: ['music/Defeat.mp3'],
    },
    build: () => instruments(true),
  },
  {
    id: 'minstrels-both-wars',
    name: 'Minstrels, Both Wars',
    description:
      'Calm tunes in peace; in war the two battle pieces in turn (RandomMind’s Battle, then the War Theme), so a long siege doesn’t repeat one track.',
    round: 1,
    tracks: {
      peace: PEACE,
      war: ['music/Battle.mp3', 'music/War_Theme.ogg'],
      victory: ['music/Victory.mp3'],
      defeat: ['music/Defeat.mp3'],
    },
    build: () => instruments(true),
  },
];

/** A bell on a post (the place-sound cards' picture). */
function bellPost(lively: boolean): Object3D {
  const k = new Kit();
  k.box(1.2, 0.08, 1.2, TIMBER_DARK, 0, 0.04, 0);
  k.box(0.12, 1.6, 0.12, TIMBER_DARK, 0, 0.8, 0);
  k.box(0.7, 0.1, 0.1, TIMBER_DARK, 0.25, 1.55, 0);
  k.add(new ConeGeometry(0.18, 0.3, 10, 1, true), GOLD, [0.45, 1.32, 0]);
  if (lively) k.box(0.3, 0.3, 0.3, TIMBER, -0.35, 0.15, 0.3);
  return k.mesh();
}

export const PLACE_SOUND_STYLES: readonly PlaceSoundStyle[] = [
  {
    id: 'lively',
    name: 'Lively',
    description:
      'Real recordings, the work heard blow by blow in time with the people’s swings: each axe stroke in the woods (birds under it), each pick at the mine, each hammer blow at a site (only once its materials are all there and someone builds), each practice blow and throw at the drill yards; a medieval street crowd and now and then the bell at the town hall. A fight blow by blow as it happens: club swings and knocks, spear thrusts, sling stones and javelins flying and landing. Full and busy.',
    round: 1,
    volume: 0.8,
    busy: 1.4,
    beds: true,
    build: () => bellPost(true),
  },
  {
    id: 'soft',
    name: 'Soft',
    description:
      'The same recordings, quieter and with fewer single hits: the place is there, but further off.',
    round: 1,
    volume: 0.45,
    busy: 0.7,
    beds: true,
    build: () => bellPost(false),
  },
  {
    id: 'work-only',
    name: 'Work Only',
    description:
      'Only the work, blow by blow in time with the people’s swings (axes, picks, hammers, practice blows and throws), and the blows of a fight as they happen (club, spear, sling, javelin; no metal): no birds and no crowd under it.',
    round: 1,
    volume: 0.6,
    busy: 1,
    beds: false,
    build: () => bellPost(false),
  },
];
