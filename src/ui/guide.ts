/**
 * The Help panel's content (user, 2026-12-28: "work on the tutorial in general and the start of the
 * game suggesting, and a help tab with questions and notes and learned stuff based on progression").
 * Pure: everything is read from the World.
 *
 * - **What next:** once First steps are done, the few most useful things to do now, chosen from
 *   the town's state (idle people, full stores, no stone yet, raids coming…). The same list feeds
 *   the goals panel, so the tutorial goes on after the hall reaches II.
 * - **Guide:** entries on each part of the game, learned as the town reaches it; the rest show
 *   how to reach them.
 * - **Questions:** common questions, answered from the player's own town where it can be.
 */
import { BUILDING_DEFS, TICK_SECONDS, UNIT_DEFS } from '../sim/config';
import { storageCapacity, storedTotal } from '../sim/storage';
import { isUnlocked } from '../sim/tech';
import type { BuildingKind, PlayerId, ResourceType, UnitKind } from '../sim/types';
import { hallLevel, type World } from '../sim/world';
import type { Goal, GoalFocus } from './goals';

/** What the town has and does, gathered once for every rule below. */
export interface GuideFacts {
  /** Game minutes since the start. */
  minutes: number;
  hall: number;
  /** Finished buildings of each kind (sites not counted). */
  built: Partial<Record<BuildingKind, number>>;
  /** Sites under way of each kind. */
  sites: Partial<Record<BuildingKind, number>>;
  units: Partial<Record<UnitKind, number>>;
  soldiers: number;
  /** Workers, miners and builders with nothing to do. */
  idle: number;
  stored: Record<ResourceType, number>;
  cap: Record<ResourceType, number>;
  techs: number;
  /** Topics paid for but with no learner inside. */
  stalled: number;
  /** Topics being studied right now. */
  studying: number;
  hallUpgrading: boolean;
  /** Raids are on and the next sets out in this many minutes (null: off). */
  raidIn: number | null;
  /** An enemy fighter has come within 40 m of the town. */
  attacked: boolean;
  stances: boolean;
  roads: number;
}

const RES: readonly ResourceType[] = ['wood', 'stone', 'gold'];

export function guideFacts(world: World, me: PlayerId): GuideFacts {
  const built: GuideFacts['built'] = {};
  const sites: GuideFacts['sites'] = {};
  let hallUpgrading = false;
  let stalled = 0;
  let studying = 0;
  let roads = 0;
  const studyAt = new Set<number>();
  for (const u of world.units.values())
    if (u.owner === me && u.task.kind === 'study') studyAt.add(u.task.buildingId);
  const mine = [];
  for (const b of world.buildings.values()) {
    if (b.owner !== me) continue;
    mine.push(b);
    if (b.kind === 'roadDirt' || b.kind === 'roadWood' || b.kind === 'roadStone') roads++;
    if (b.complete) built[b.kind] = (built[b.kind] ?? 0) + 1;
    else sites[b.kind] = (sites[b.kind] ?? 0) + 1;
    if (b.kind === 'townHall' && b.upgrade) hallUpgrading = true;
    if (b.research.length > 0) {
      if (studyAt.has(b.id)) studying += b.research.length;
      else stalled += b.research.length;
    }
  }
  const units: GuideFacts['units'] = {};
  let soldiers = 0;
  let idle = 0;
  let attacked = false;
  for (const u of world.units.values()) {
    if (u.owner === me) {
      units[u.kind] = (units[u.kind] ?? 0) + 1;
      if (UNIT_DEFS[u.kind].damage > 0) soldiers++;
      else if ((u.kind === 'worker' || u.kind === 'miner' || u.kind === 'builder') && u.task.kind === 'idle')
        idle++;
    } else if (!attacked && UNIT_DEFS[u.kind].damage > 0 && u.kind !== 'horse') {
      attacked = mine.some((b) => (b.pos.x - u.pos.x) ** 2 + (b.pos.z - u.pos.z) ** 2 < 40 * 40);
    }
  }
  const stored = { wood: 0, stone: 0, gold: 0 };
  const cap = { wood: 0, stone: 0, gold: 0 };
  for (const r of RES) {
    stored[r] = storedTotal(world, me, r);
    cap[r] = storageCapacity(world, me, r);
  }
  const raids = world.raids;
  const raidIn =
    raids.on && raids.target === me ? Math.max(0, ((raids.next - world.tick) * TICK_SECONDS) / 60) : null;
  return {
    minutes: (world.tick * TICK_SECONDS) / 60,
    hall: hallLevel(world, me),
    built,
    sites,
    units,
    soldiers,
    idle,
    stored,
    cap,
    techs: world.players[me]?.techs.length ?? 0,
    stalled,
    studying,
    hallUpgrading,
    raidIn,
    attacked,
    stances: isUnlocked(world, me, 'stances'),
    roads,
  };
}

const has = (f: GuideFacts, kind: BuildingKind, sitesToo = true): boolean =>
  (f.built[kind] ?? 0) > 0 || (sitesToo && (f.sites[kind] ?? 0) > 0);

/**
 * What to do next, most useful first (after First steps; the goals panel shows the top three).
 * Each rule looks at the town and speaks only when it applies.
 */
export function suggestions(f: GuideFacts): Goal[] {
  const out: Goal[] = [];
  const add = (g: Omit<Goal, 'done'>): void => {
    out.push({ ...g, done: false });
  };
  if (f.attacked && f.soldiers === 0)
    add({
      text: 'Enemies near your town: ring the bell or train soldiers',
      why: 'Villagers run to the hall and Safe Houses when the bell rings (Rules tab, U). A Training Yard trains clubmen.',
      show: { kind: 'build', building: 'trainingYard' },
    });
  if (f.raidIn !== null && f.raidIn < 6 && f.soldiers < 4)
    add({
      text: `Raiders set out in about ${Math.ceil(f.raidIn)} min: get a few soldiers ready`,
      why: 'Raiders come for your town from the enemy village. Clubmen from the Training Yard are quick to train.',
      show: { kind: 'build', building: 'trainingYard' },
    });
  if (f.idle > 0)
    add({
      text: `${f.idle} ${f.idle === 1 ? 'person is' : 'people are'} idle: give them work`,
      why: 'Press . (full stop) to jump to the next idle one, then right-click a tree, a deposit or a site.',
      show: { kind: 'idle' },
    });
  if (f.stalled > 0)
    add({
      text: `${f.stalled} paid topic${f.stalled === 1 ? '' : 's'} waiting for a learner`,
      why: 'Nobody studies by themselves: select the building and press + Learner, or right-click it with workers.',
      show: { kind: 'tab', tab: 'research' },
    });
  for (const r of RES)
    if (f.cap[r] > 0 && f.stored[r] >= f.cap[r] * 0.95)
      add({
        text: `Your ${r} stores are full (${f.stored[r]}/${f.cap[r]})`,
        why: `Spend it, upgrade a store, or build another ${r === 'wood' ? 'Wood' : r === 'stone' ? 'Stone' : 'Gold'} Store: what can't be stored is left lying on the ground.`,
        show: { kind: 'build', building: 'storehouse', store: r },
      });
  if (f.hall >= 1 && !has(f, 'builderYard'))
    add({
      text: "Build a Builder's Yard and train builders",
      why: 'Builders raise buildings and upgrades much faster than workers.',
      show: { kind: 'build', building: 'builderYard' },
    });
  if (f.hall >= 2 && !has(f, 'miningWorkshop'))
    add({
      text: 'Start on stone: a Mining Workshop near grey rock',
      why: 'Stone is needed for the hall’s level III, walls and better buildings. Workers retrain as miners there.',
      show: { kind: 'build', building: 'miningWorkshop' },
    });
  if (has(f, 'miningWorkshop', false) && (f.units.miner ?? 0) === 0)
    add({
      text: 'Retrain a worker as a miner at the Mining Workshop',
      why: 'Select the workshop and retrain, or right-click it with a worker. Miners work stone and gold deposits.',
      show: { kind: 'build', building: 'miningWorkshop' },
    });
  if ((f.units.miner ?? 0) > 0 && f.cap.stone === 0)
    add({
      text: 'Build a Stone Store near the deposit',
      why: 'Miners need somewhere to put the stone; close by means short walks.',
      show: { kind: 'build', building: 'storehouse', store: 'stone' },
    });
  if (f.studying + f.stalled === 0 && f.hall >= 1)
    add({
      text: 'Nothing is being researched: start a topic',
      why: 'Research tab (T): better tools, new buildings and units. Then send a learner in.',
      show: { kind: 'tab', tab: 'research' },
    });
  if ((f.minutes > 20 || f.hall >= 2) && !has(f, 'trainingYard'))
    add({
      text: 'Think about defence: a Training Yard',
      why: 'Raids come later in the game. Soldiers trained in time keep your workers safe.',
      show: { kind: 'build', building: 'trainingYard' },
    });
  if (has(f, 'trainingYard', false) && !has(f, 'warTent') && f.soldiers >= 3)
    add({
      text: 'A War Tent teaches your soldiers formations and stances',
      why: 'The bell, the war horn, formations (V) and stances (O) are learned there.',
      show: { kind: 'build', building: 'warTent' },
    });
  if (f.soldiers > 0 && !f.stances && has(f, 'warTent', false))
    add({
      text: 'Research Stances at the War Tent',
      why: 'Your soldiers start on Hold Ground. Defensive and Aggressive let them answer an enemy by themselves.',
      show: { kind: 'tab', tab: 'research' },
    });
  if (f.hall >= 2 && !has(f, 'safeHouse'))
    add({
      text: 'Build a Safe House for your villagers',
      why: 'When the bell rings, villagers shelter there: the hall alone has room for only a few.',
      show: { kind: 'build', building: 'safeHouse' },
    });
  if (f.hall >= 2 && f.roads === 0)
    add({
      text: 'Lay a road between your stores and the work',
      why: 'People walk faster on roads (Build tab, Roads).',
      show: { kind: 'tab', tab: 'build' },
    });
  const next = BUILDING_DEFS.townHall.levels?.[f.hall - 1];
  if (next && !f.hallUpgrading && f.hall >= 1)
    add({
      text: `Upgrade the town hall to level ${['I', 'II', 'III', 'IV', 'V'][f.hall] ?? f.hall + 1}`,
      why: 'Each hall level opens more buildings, research and room for people.',
      show: { kind: 'hall' },
    });
  return out;
}

/** An entry of the Guide: learned once the town has reached it. */
export interface GuideEntry {
  id: string;
  title: string;
  /** What it is and how it works (HTML). */
  body: string;
  learned: boolean;
  /** How to reach it, while not learned. */
  hint: string;
  /** Where it is done: the buildings and tabs it is about (user, 2026-12-28: "guide entries link
   * to their research and buildings"). */
  links: GuideLink[];
}

export interface GuideLink {
  label: string;
  focus: GoalFocus;
}

/** The Guide's entries, in the order a game meets them. */
export function guideEntries(f: GuideFacts): GuideEntry[] {
  const e = (
    id: string,
    title: string,
    learned: boolean,
    hint: string,
    body: string,
    links: GuideLink[] = [],
  ): GuideEntry => ({ id, title, body, learned, hint, links });
  const find = (label: string, building: BuildingKind): GuideLink => ({
    label,
    focus: { kind: 'find', building },
  });
  const research: GuideLink = { label: 'Research tab', focus: { kind: 'tab', tab: 'research' } };
  const build: GuideLink = { label: 'Build tab', focus: { kind: 'tab', tab: 'build' } };
  return [
    e(
      'founding',
      'Founding your town',
      true,
      '',
      'You start with one worker and a scout. Pick open, flat ground near trees and grey stone, place the <b>Town Hall</b> (Build tab, B), and bring it its wood. You found only one town, so choose well. If the hall falls, you lose.',
      [find('Town Hall', 'townHall'), build],
    ),
    e(
      'wood',
      'Wood and stores',
      f.hall >= 1,
      'Found your town',
      'Wood builds almost everything at first. Workers carry it to a <b>store</b>; the hall keeps nothing. Put stores close to the work: shorter walks, more wood. A full store means wood is left lying on the ground.',
      [find('A store', 'storehouse'), build],
    ),
    e(
      'people',
      'Workers and idle people',
      (f.units.worker ?? 0) >= 3,
      'Train two more workers',
      'The hall trains workers. Press <kbd>.</kbd> to find someone idle, <kbd>P</kbd> for everyone by job. Hold <kbd>Ctrl</kbd> to see who is idle and what each building is doing.',
      [{ label: 'Next idle person', focus: { kind: 'idle' } }, find('Town Hall', 'townHall')],
    ),
    e(
      'research',
      'Research and learners',
      f.techs > 0 || f.studying + f.stalled > 0,
      'Start your first topic',
      'Each field is studied at its own building (the hall, the Woodcutters’ Hall, the Workers’ Guild…). Pay for a topic, then send <b>learners</b> inside: nobody goes by themselves, and more learners study faster.',
      [research, find('Town Hall', 'townHall')],
    ),
    e(
      'builders',
      'Builders and upgrades',
      (f.units.builder ?? 0) > 0,
      "Build a Builder's Yard",
      'Builders bring the materials and raise sites and upgrades much faster than workers. Order an upgrade in a building’s panel, then send builders.',
      [find("Builder's Yard", 'builderYard'), build],
    ),
    e(
      'stone',
      'Stone, gold and miners',
      (f.units.miner ?? 0) > 0,
      'Retrain a miner at a Mining Workshop (hall II)',
      'Workers retrain as <b>miners</b> at a Mining Workshop near grey rock. Miners work stone and gold deposits and carry to a Stone or Gold Store. Gold pays for the dearest topics and buildings. On the hills stand a few <b>Mountain Rocks</b> (5,000 stone each): build a <b>Quarry</b> by one, and its miners leave the stone in the Quarry’s yard; right-click the Quarry with workers to carry it to town.',
      [find('Mining Workshop', 'miningWorkshop'), build],
    ),
    e(
      'soldiers',
      'Soldiers',
      f.soldiers > 0,
      'Train a soldier at a Training Yard',
      'Clubmen and spearmen come from the Training Yard; slingers and javelin men from the Throwing Range. Right-click an enemy to fight, <kbd>Z</kbd> to attack an area, <kbd>K</kbd>/<kbd>J</kbd> to guard or patrol. Hits from the side do 25 % more, from behind 50 %.',
      [find('Training Yard', 'trainingYard'), find('Throwing Range', 'throwingRange')],
    ),
    e(
      'stances',
      'Stances',
      f.soldiers > 0,
      'Train a soldier',
      'Your soldiers start on <b>Hold Ground</b>: they stay where they are and do nothing by themselves, even when hit, until you give an order. Stances (War Tent) adds <b>Defensive</b> (fight what comes near, come back) and <b>Aggressive</b> (chase what they see). <kbd>O</kbd> cycles; a mark at their feet shows a stance other than Hold Ground.',
      [find('War Tent', 'warTent'), research],
    ),
    e(
      'raids',
      'Raids, the bell and Safe Houses',
      f.attacked || has(f, 'safeHouse') || f.minutes >= 30,
      'Play on: raids come later in the game',
      'Raiders come from the enemy village. A fight out of view raises an alert, a red mark on the minimap and an arrow at the screen edge (<kbd>Backspace</kbd> jumps there). The <b>bell</b> sends villagers to the hall and Safe Houses; the <b>war horn</b> (<kbd>C</kbd>) calls soldiers to arms.',
      [find('Safe House', 'safeHouse'), find('Town Hall', 'townHall')],
    ),
    e(
      'tactics',
      'Formations and the War Tent',
      has(f, 'warTent', false),
      'Build a War Tent',
      'Formations (<kbd>V</kbd> cycles, right-drag draws the front): Line first, then Column, Loose, Square and Wedge with War Tent levels. Skirmish lets throwers step back from melee.',
      [find('War Tent', 'warTent'), research],
    ),
    e(
      'roads',
      'Roads',
      f.roads > 0,
      'Lay a road',
      'Click each corner, right-click to lay the line. Dirt, then plank and paved roads after research. A better road over an old one costs half. <kbd>G</kbd> switches move orders between the fastest way (roads) and straight lines.',
      [build, research],
    ),
    e(
      'walls',
      'Walls and towers',
      has(f, 'wallwright') || has(f, 'fence') || has(f, 'palisade'),
      "Build a Wallwright's Yard",
      'Fences, then palisades, wall-walks and stone walls, upgraded along their length; gates let your people through. Soldiers on a wall-walk or in a watchtower throw further from the height.',
      [find("Wallwright's Yard", 'wallwright'), build],
    ),
    e(
      'horses',
      'Horses and riders',
      has(f, 'ranch', false),
      'Build a Ranch',
      'A wrangler catches wild horses; they breed at the ranch. Soldiers and scouts ride out faster on them, and pack horses carry more.',
      [find('Ranch', 'ranch'), research],
    ),
  ];
}

/** A common question, with its answer for this town when there is one. */
export interface GuideQuestion {
  q: string;
  a: string;
  /** What is going on in your town right now that answers it (null: nothing particular). */
  now: string | null;
}

export function guideQuestions(f: GuideFacts): GuideQuestion[] {
  const full = RES.filter((r) => f.cap[r] > 0 && f.stored[r] >= f.cap[r] * 0.95);
  return [
    {
      q: 'Why isn’t my wood (or stone) going up?',
      a: 'People must be working and have a store to bring it to. A full store stops it; so do long walks.',
      now:
        [
          f.idle > 0 ? `${f.idle} idle` : '',
          full.length ? `full: ${full.join(', ')}` : '',
          f.cap.wood === 0 && f.hall >= 1 ? 'no Wood Store yet' : '',
        ]
          .filter(Boolean)
          .join(' · ') || null,
    },
    {
      q: 'Why can’t I build something?',
      a: 'Its card says why: not enough of something, research first, a higher hall level, or the limit per hall level (Safe Houses). Red ground when placing means the spot is blocked or too steep.',
      now: null,
    },
    {
      q: 'Why doesn’t my research move?',
      a: 'A paid topic moves only while a learner is inside. Select the building and press + Learner, or right-click it with workers.',
      now: f.stalled > 0 ? `${f.stalled} topic${f.stalled === 1 ? '' : 's'} waiting for a learner` : null,
    },
    {
      q: 'How do I get stone and gold?',
      a: 'From hall II: a Mining Workshop near grey rock, retrain workers as miners there, and a Stone or Gold Store nearby.',
      now: f.hall < 2 ? 'first upgrade the hall to II' : (f.units.miner ?? 0) === 0 ? 'no miners yet' : null,
    },
    {
      q: 'My soldiers don’t fight back by themselves?',
      a: 'They start on Hold Ground: they do nothing by themselves, even when hit, until you order them. Research Stances at the War Tent for Defensive and Aggressive, then press O.',
      now: f.soldiers > 0 && !f.stances ? 'Stances not researched yet' : null,
    },
    {
      q: 'When do enemies come?',
      a: 'Raids from the enemy village begin later in a game (around 40 minutes). You can switch them off in a new game’s settings.',
      now: f.raidIn !== null ? `next raid in about ${Math.ceil(f.raidIn)} min` : null,
    },
    {
      q: 'Where are my people?',
      a: 'People tab (P) lists everyone by job; click a row to select them. Hold Ctrl to see idle people and what each building does.',
      now: null,
    },
    {
      q: 'How do I win?',
      a: 'Take every rival town hall. You lose if yours falls.',
      now: null,
    },
  ];
}

/** A tip shown once, the first time its moment comes (ui/helpPanel.ts keeps which were shown). */
export interface FirstTip {
  id: string;
  text: string;
}

/**
 * The first-time tips whose moment is now (user, 2026-12-28: tips the first time something
 * happens, "a short notice once"). Each is shown once per browser, while Help for new players is on.
 */
export function firstTimeTips(f: GuideFacts): FirstTip[] {
  const out: FirstTip[] = [];
  const tip = (on: boolean, id: string, text: string): void => {
    if (on) out.push({ id, text });
  };
  const full = (Object.keys(f.cap) as ResourceType[]).some((r) => f.cap[r] > 0 && f.stored[r] >= f.cap[r]);
  tip(f.idle > 0 && f.minutes >= 1, 'idle', 'Someone is idle: press <kbd>.</kbd> to find them');
  tip(full, 'full', 'A store is full: build another store or spend it');
  tip(f.stalled > 0, 'learners', 'A topic is paid for but nobody studies it: send learners inside');
  // Only while it is true (playtest 2027-01-02: it showed in a 38-minute scenario town with 30 learned).
  tip(f.techs === 1, 'firstTopic', 'Your first topic is learned: the Research tab shows what it opened');
  tip(
    f.raidIn !== null && f.raidIn <= 2,
    'raid',
    'Raiders are coming: train soldiers, ring the bell when they arrive',
  );
  tip(f.attacked, 'attacked', 'You are under attack: <kbd>Backspace</kbd> jumps to the fight');
  tip(
    f.soldiers > 0,
    'soldier',
    'Your first soldier: right-click an enemy to fight; it holds its ground until told',
  );
  tip(
    f.hall === 2,
    'hall2',
    'Town Hall II: new buildings and topics are open in the Build and Research tabs',
  );
  return out;
}
