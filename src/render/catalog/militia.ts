/**
 * Militia options: the first soldiers of the Wood Age. Each option dresses
 * all four kinds alike (one look for your army): clubmen and spearmen from
 * the Training Yard, slingers and javelineers from the Throwing Range. Same
 * rig and animations as the workers; the team color is the main garment,
 * and the weapon tells the kinds apart at a glance.
 */
import { CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { part, shade } from '../models/modelKit';
import { DEFAULT_PROPORTIONS, type HumanModel, type HumanTool } from '../models/humanRig';
import { armShield, type Outfit, type ShieldSpec } from '../models/humanBody';
import type { UnitKind } from '../../sim/types';
import type { VariantMeta } from './types';
import { person } from './workers';
import { DATA as KNIGHT } from '../prebuilt/data/knight';
import { DATA as VIKING } from '../prebuilt/data/viking';
import { DATA as WARRIOR } from '../prebuilt/data/warrior';
import { type RiggedData, riggedPerson } from '../prebuilt/riggedPerson';

/** A militia of ready-made people (Quaternius, CC0) on our rig, our weapons and shields in hand. */
function readyMilitia(data: RiggedData, shield: (team: number, kind: MilitiaKind) => ShieldSpec) {
  return (team: number, kind: MilitiaKind): HumanModel => {
    const m = riggedPerson(data, team, TOOLS[kind], { lift: 0.15, sat: 0.1, head: 0.62 });
    if (kind === 'clubman' || kind === 'spearman') {
      const s = armShield(m, shield(team, kind));
      s.visible = false;
      m.shield = s;
    }
    return m;
  };
}

/** The soldier kinds a militia look dresses. */
export type MilitiaKind = Extract<UnitKind, 'clubman' | 'spearman' | 'slinger' | 'javelineer'>;

export const MILITIA_KINDS: readonly MilitiaKind[] = ['clubman', 'spearman', 'slinger', 'javelineer'];

export interface MilitiaVariant extends VariantMeta {
  build(teamColor: number, kind: MilitiaKind): HumanModel;
}

const TOOLS: Record<MilitiaKind, HumanTool> = {
  clubman: 'club',
  spearman: 'spear',
  slinger: 'sling',
  javelineer: 'javelin',
};

const SKIN = 0xe2b48c;
const SKIN_TAN = 0xc99670;
const LINEN = 0xd9cdb0;
const LEATHER = 0x6a4428;
const LEATHER_DARK = 0x4a3020;
const BOOT = 0x3b2a1e;
const HIDE = 0x8a6a48;

const WICKER = 0xb89a5e;
const WICKER_DARK = 0x8a6e3e;

/**
 * A round woven wicker shield on the left forearm, the team color on its
 * face and an iron boss (user: "add shields for a later upgrade for
 * fighters"). Hidden until Wicker Shields is researched (UnitView).
 */
function wickerShield(m: HumanModel, team: number): Group {
  const shield = new Group();
  // Strapped to the outside of the forearm, the face turned out to the left.
  shield.position.set(-0.07, -m.proportions.forearm * 0.55, 0.02);
  shield.rotation.set(0, 0, Math.PI / 2);
  part(new CylinderGeometry(0.25, 0.25, 0.035, 16), WICKER, 0, 0, 0, shield);
  // Woven rings, then a team-painted ring and the boss.
  for (const r of [0.22, 0.16, 0.1])
    part(new TorusGeometry(r, 0.008, 3, 18), WICKER_DARK, 0, 0.019, 0, shield, {
      rotation: [Math.PI / 2, 0, 0],
    });
  part(new TorusGeometry(0.235, 0.018, 4, 20), team, 0, 0.02, 0, shield, { rotation: [Math.PI / 2, 0, 0] });
  part(new SphereGeometry(0.055, 8, 6), 0x5a5652, 0, 0.025, 0, shield, { scale: [1, 0.55, 1] });
  shield.visible = false;
  m.joints.lElbow.add(shield);
  return shield;
}

/**
 * Builds a militia look from an outfit per kind. `upgradeShield` gives the
 * melee men's Wicker Shields upgrade its own look (hidden until researched);
 * without it, the woven wicker shield.
 */
function militia(
  outfit: (team: number, kind: MilitiaKind) => Outfit,
  upgradeShield?: (team: number, kind: MilitiaKind) => ShieldSpec,
) {
  return (team: number, kind: MilitiaKind): HumanModel => {
    const m = person((t) => outfit(t, kind), DEFAULT_PROPORTIONS, TOOLS[kind])(team);
    if (kind === 'clubman' || kind === 'spearman') {
      if (upgradeShield) {
        const shield = armShield(m, upgradeShield(team, kind));
        shield.visible = false;
        m.shield = shield;
      } else m.shield = wickerShield(m, team);
    }
    return m;
  };
}

const STEEL_RIM = 0x9aa2a8;
const GOLD_TRIM = 0xd9b04a;

export const MILITIA_VARIANTS: readonly MilitiaVariant[] = [
  {
    id: 'levy-tunics',
    name: 'Levy Tunics',
    description:
      'Villagers called to arms: team tunics over linen, leather belts. Melee men wear a padded team coif; throwers go bareheaded with a sash.',
    round: 1,
    build: militia((team, kind) => ({
      build: kind === 'spearman' ? 'broad' : 'normal',
      skin: kind === 'slinger' ? SKIN : SKIN_TAN,
      hair: 0x4a3020,
      hairStyle: 'short',
      shirt: team,
      sleeves: 'long',
      tunicSkirt: team,
      quilted: kind === 'clubman' || kind === 'spearman',
      trousers: 0x5a4a3a,
      boots: BOOT,
      belt: LEATHER_DARK,
      ...(kind === 'clubman' || kind === 'spearman' ? { hat: { kind: 'coif' as const, color: team } } : {}),
    })),
  },
  {
    id: 'hide-warband',
    name: 'Hide Warband',
    description:
      'Rough and ready: hide jerkins over team shirts, wrapped shins and leather bracers. Clubmen and spearmen in a team hood, capelet and fur collar with a team shield on the back; slingers with a stone pouch, javelineers with spare javelins on the back.',
    round: 1,
    build: militia((team, kind) => ({
      build: kind === 'clubman' ? 'broad' : 'normal',
      skin: SKIN_TAN,
      hair: 0x2e2018,
      hairStyle: 'long',
      ...(kind === 'clubman' || kind === 'spearman' ? { beard: 0x2e2018 } : {}),
      shirt: team,
      sleeves: 'rolled',
      apron: HIDE,
      trousers: 0x3e3a34,
      boots: BOOT,
      belt: LEATHER,
      ...(kind === 'clubman' || kind === 'spearman'
        ? { hood: team, capelet: team }
        : { hat: { kind: 'knitCap' as const, color: team } }),
      // Detail (user: "each one needs a bit more detail"): wrapped shins
      // and leather bracers on all; a fur collar and a team-faced shield on
      // the back for the melee men; a stone pouch and strap for the
      // slinger, spare javelins for the javelineer.
      legWraps: 0xb8a888,
      bracers: LEATHER_DARK,
      ...(kind === 'clubman' || kind === 'spearman'
        ? { furCollar: 0x6a5440, backShield: { face: team, rim: 0x5a4a3a } }
        : {}),
      ...(kind === 'slinger' ? { pouch: LEATHER, strap: LEATHER_DARK } : {}),
      ...(kind === 'javelineer' ? { backJavelins: 0x9a7a4a, strap: LEATHER_DARK, pouch: LEATHER } : {}),
    })),
  },
  {
    id: 'watchmen',
    name: 'Town Watch',
    description:
      'A neater town watch: long team coats with a leather belt and a linen kerchief. Melee men in a team capelet; throwers with a kerchief on the head.',
    round: 1,
    build: militia((team, kind) => ({
      build: 'normal',
      skin: SKIN,
      hair: 0x6a4a2a,
      hairStyle: 'short',
      shirt: team,
      sleeves: 'long',
      tunicSkirt: team,
      vest: LEATHER,
      trousers: 0x4a4038,
      boots: BOOT,
      belt: LEATHER_DARK,
      ...(kind === 'clubman' || kind === 'spearman'
        ? { capelet: team, hat: { kind: 'coif' as const, color: LINEN } }
        : { hat: { kind: 'kerchief' as const, color: LINEN } }),
    })),
  },
  // ---------------------------------------------------------------- round 2
  // Art direction (user's reference soldiers; "each type of people needs to
  // be distinct easily"): every kind its own head and outline, the team color
  // on a big area, the shield upgrade as a team-painted shield like theirs.
  {
    id: 'warband-by-kind',
    name: 'Warband by Kind',
    description:
      'Each kind reads at a glance: clubmen broad in a fur cap and hide, spearmen in a conical nasal helm and a quilted team coat, javelineers in a crested leather cap with javelins on the back, slingers bareheaded in a team vest with a stone pouch. With Wicker Shields: a round team shield for clubmen, a tall team kite with a gold rim for spearmen.',
    round: 2,
    build: militia(
      (team, kind) => {
        const base = {
          skin: SKIN_TAN,
          hair: 0x2e2018,
          boots: BOOT,
          belt: LEATHER,
          legWraps: 0xb8a888,
          bracers: LEATHER_DARK,
        } as const;
        switch (kind) {
          case 'clubman':
            return {
              ...base,
              build: 'broad',
              hairStyle: 'long',
              beard: 0x2e2018,
              shirt: team,
              sleeves: 'rolled',
              apron: HIDE,
              trousers: 0x3e3a34,
              furCollar: 0x6a5440,
              hat: { kind: 'furCap', color: team },
            };
          case 'spearman':
            return {
              ...base,
              build: 'normal',
              hairStyle: 'short',
              beard: 0x3a2a1c,
              shirt: team,
              sleeves: 'long',
              tunicSkirt: team,
              quilted: true,
              trousers: 0x4a4038,
              hat: { kind: 'nasalHelm', color: team },
            };
          case 'javelineer':
            return {
              ...base,
              build: 'slim',
              hairStyle: 'short',
              shirt: LINEN,
              sleeves: 'rolled',
              capelet: team,
              tunicSkirt: team,
              trousers: 0x5a4a3a,
              backJavelins: 0x9a7a4a,
              strap: LEATHER_DARK,
              hat: { kind: 'leatherCap', color: team },
            };
          case 'slinger':
            return {
              ...base,
              build: 'slim',
              hairStyle: 'long',
              shirt: LINEN,
              sleeves: 'rolled',
              vest: team,
              trousers: 0x6a5a44,
              pouch: LEATHER,
              strap: LEATHER_DARK,
            };
        }
      },
      (team, kind) =>
        kind === 'spearman'
          ? { shape: 'kite', face: team, rim: GOLD_TRIM, boss: GOLD_TRIM }
          : { shape: 'round', face: team, rim: STEEL_RIM, boss: 0x5a5652 },
    ),
  },
  {
    id: 'levy-ranks',
    name: 'Levy Ranks',
    description:
      'A drilled town levy, ranked by kit: spearmen in a steel kettle hat and long team coat, clubmen in a leather cap and padded jerkin, javelineers in a linen coif and team capelet, slingers in a team knit cap. With Wicker Shields: team kites for spearmen, round team boards for clubmen.',
    round: 2,
    build: militia(
      (team, kind) => ({
        build: kind === 'clubman' ? 'broad' : kind === 'spearman' ? 'normal' : 'slim',
        skin: SKIN,
        hair: 0x5a3a22,
        hairStyle: 'short',
        ...(kind === 'spearman' || kind === 'clubman' ? { beard: 0x5a3a22 } : {}),
        shirt: kind === 'javelineer' || kind === 'slinger' ? LINEN : team,
        sleeves: kind === 'slinger' ? 'rolled' : 'long',
        ...(kind === 'spearman' ? { tunicSkirt: team, vest: LEATHER } : {}),
        ...(kind === 'clubman' ? { quilted: true, tunicSkirt: shade(team, 0.85) } : {}),
        ...(kind === 'javelineer' ? { capelet: team, backJavelins: 0x9a7a4a, strap: LEATHER_DARK } : {}),
        ...(kind === 'slinger' ? { vest: team, pouch: LEATHER, strap: LEATHER_DARK } : {}),
        trousers: 0x4a4038,
        boots: BOOT,
        belt: LEATHER_DARK,
        hat:
          kind === 'spearman'
            ? { kind: 'kettleHat', color: team }
            : kind === 'clubman'
              ? { kind: 'leatherCap', color: team }
              : kind === 'javelineer'
                ? { kind: 'coif', color: LINEN }
                : { kind: 'knitCap', color: team },
      }),
      (team, kind) =>
        kind === 'spearman'
          ? { shape: 'kite', face: team, rim: STEEL_RIM, boss: STEEL_RIM }
          : { shape: 'round', face: team, rim: 0x6a4428, boss: 0x5a5652 },
    ),
  },
  // Round 3 (user on Hide Warband: "needs even more improving for animations, small variants
  // of animations, but also the models could be better, nicer to look at"). Every soldier now
  // moves their own way (gait, idle tempo, a sentry stance with the weapon grounded); these two
  // keep the warband's hide-and-fur character with friendlier, clearer figures: light faces
  // (no dark beard or hood hiding them), the team color on bigger areas, the capelet in pieces
  // that move with the arms, and each kind's own headgear.
  {
    id: 'warband-refined',
    name: 'Hide Warband, Refined',
    description:
      'Your Hide Warband made friendlier and clearer: open faces with short brown beards, team tunics down to the thigh, hide capelets over the shoulders that lift with the arms, fur caps for clubmen, a team hood for spearmen, a leather cap for javelineers, a knit cap for slingers. With Wicker Shields: round team shields with a hide rim.',
    round: 3,
    build: militia(
      (team, kind) => {
        const melee = kind === 'clubman' || kind === 'spearman';
        return {
          build: kind === 'clubman' ? 'broad' : melee ? 'normal' : 'slim',
          skin: SKIN,
          hair: 0x6a4024,
          hairStyle: kind === 'slinger' ? 'long' : 'short',
          ...(melee ? { beard: 0x7a4a28 } : {}),
          shirt: team,
          sleeves: melee ? 'long' : 'rolled',
          tunicSkirt: team,
          trousers: 0x4a4038,
          boots: BOOT,
          belt: LEATHER,
          legWraps: 0xc8b898,
          bracers: LEATHER_DARK,
          ...(kind === 'clubman'
            ? { capelet: HIDE, furCollar: 0x7a6248, hat: { kind: 'furCap' as const, color: HIDE } }
            : {}),
          ...(kind === 'spearman'
            ? { capelet: HIDE, hood: team, backShield: { face: team, rim: HIDE } }
            : {}),
          ...(kind === 'javelineer'
            ? {
                vest: HIDE,
                backJavelins: 0x9a7a4a,
                strap: LEATHER_DARK,
                hat: { kind: 'leatherCap' as const, color: HIDE },
              }
            : {}),
          ...(kind === 'slinger'
            ? {
                apron: HIDE,
                pouch: LEATHER,
                strap: LEATHER_DARK,
                hat: { kind: 'knitCap' as const, color: team },
              }
            : {}),
        };
      },
      (team) => ({ shape: 'round', face: team, rim: HIDE, boss: 0x5a5652 }),
    ),
  },
  {
    id: 'painted-warband',
    name: 'Painted Warband',
    description:
      'Bright storybook soldiers: big team tunics over pale linen, padded coats for the melee men, a steel kettle hat on clubmen and a nasal helm on spearmen, linen coifs and team capelets on the throwers; everyone clean-faced and easy to read from far. With Wicker Shields: a tall team kite with a gold rim for spearmen, a round team board with a steel rim for clubmen.',
    round: 3,
    build: militia(
      (team, kind) => {
        const melee = kind === 'clubman' || kind === 'spearman';
        return {
          build: kind === 'clubman' ? 'broad' : melee ? 'normal' : 'slim',
          skin: kind === 'javelineer' ? SKIN_TAN : SKIN,
          hair: 0x8a5a30,
          hairStyle: 'short',
          shirt: melee ? team : LINEN,
          sleeves: 'long',
          tunicSkirt: team,
          quilted: melee,
          trousers: 0x5a4c3e,
          boots: BOOT,
          belt: LEATHER_DARK,
          ...(kind === 'clubman' ? { hat: { kind: 'kettleHat' as const, color: team } } : {}),
          ...(kind === 'spearman' ? { hat: { kind: 'nasalHelm' as const, color: team } } : {}),
          ...(kind === 'javelineer'
            ? {
                capelet: team,
                backJavelins: 0x9a7a4a,
                strap: LEATHER_DARK,
                hat: { kind: 'coif' as const, color: LINEN },
              }
            : {}),
          ...(kind === 'slinger'
            ? {
                capelet: team,
                pouch: LEATHER,
                strap: LEATHER_DARK,
                hat: { kind: 'coif' as const, color: LINEN },
              }
            : {}),
        };
      },
      (team, kind) =>
        kind === 'spearman'
          ? { shape: 'kite', face: team, rim: GOLD_TRIM, boss: GOLD_TRIM }
          : { shape: 'round', face: team, rim: STEEL_RIM, boss: STEEL_RIM },
    ),
  },
  // Ready-made (user: "go online, take stuff that was built already"): characters from
  // Quaternius' Ultimate Animated Character Pack (CC0), worn on our own skeleton so every
  // animation, weapon and shield works; skin repainted to ours, the team on their tabard or tunic.
  {
    id: 'ready-knights',
    name: 'Ready-made Knights',
    description:
      'Ready-made armoured men (Quaternius, free CC0) on our own skeleton: steel helm and plate, a tabard in your team colour, our weapons in hand; kite shields with Wicker Shields. A first try of ready-made people (these are knights: maybe for later soldiers).',
    round: 4,
    build: readyMilitia(KNIGHT, (team) => ({ shape: 'kite', face: team, rim: STEEL_RIM, boss: STEEL_RIM })),
  },
  {
    id: 'ready-vikings',
    name: 'Ready-made Northmen',
    description:
      'Ready-made bearded warriors (Quaternius, free CC0) on our own skeleton: team tunic, leather trousers and belt, long hair and beard, our weapons in hand; round team shields with Wicker Shields.',
    round: 4,
    build: readyMilitia(VIKING, (team) => ({ shape: 'round', face: team, rim: 0x6a4428, boss: 0x5a5652 })),
  },
  {
    id: 'ready-warriors',
    name: 'Ready-made Men-at-arms',
    description:
      'Ready-made soldiers (Quaternius RPG Characters, free CC0) on our own skeleton: mail and plate pieces, a tabard in your team colour, leather boots, our weapons in hand; round team shields with Wicker Shields. Closer to true-to-life proportions than the other ready-made ones.',
    round: 4,
    build: readyMilitia(WARRIOR, (team) => ({ shape: 'round', face: team, rim: STEEL_RIM, boss: STEEL_RIM })),
  },
];
