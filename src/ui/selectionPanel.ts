/**
 * Bottom-center selection panel. Renders a SelectionInfo view model: a card
 * grid for groups, a detail sheet for one unit, building or resource, with
 * the building's actions (train a worker, send a worker to become a miner).
 */
import { FORMATIONS } from '../sim/formations';
import { glyph } from './glyphs';
import { HAWK } from '../sim/config';
import { RESEARCH, UNIT_DEFS } from '../sim/config';
import type { Cost, EntityId, FormationKind, ResourceType, Stance, UnitKind, Gear } from '../sim/types';
import { costParts, formatGameTime, unitKindName } from './describe';
import { tipAttr } from './tooltip';
import { roman } from './dock';
import {
  activityIcon,
  builderPortrait,
  GOLD_NODE_ICON,
  minerPortrait,
  RESOURCE_ICONS,
  STONE_NODE_ICON,
  TREE_ICON,
  storehouseIcon,
  townHallIcon,
  workerPortrait,
  workshopIcon,
  fighterPortrait,
} from './icons';
import type {
  BuildingDetail,
  NodeDetail,
  FitOffer,
  FormationRow,
  RetrainOffer,
  SelectionInfo,
  Stat,
  TrainOffer,
  UnitCard,
  UnitDetail,
  Health,
  StanceRow,
} from './selectionInfo';

/** Shift-click on a train button queues this many. */
const TRAIN_BATCH = 5;

export type PanelAction =
  /** Shift-click queues several (`count`). */
  | { kind: 'train'; buildingId: EntityId; unit: UnitKind; count: number }
  /** Start / cancel the building's next upgrade. */
  | { kind: 'upgrade'; buildingId: EntityId }
  | { kind: 'cancelUpgrade'; buildingId: EntityId }
  /** Research building: send a worker in to study. */
  | { kind: 'sendScholar'; buildingId: EntityId }
  | { kind: 'leaveStudy'; buildingId: EntityId; all: boolean }
  /** Opens the Research tab at this building's topics. */
  | { kind: 'openResearch'; buildingId: EntityId }
  /** Builders: build by themselves, or wait to be sent. */
  | { kind: 'autoBuild'; unitId: EntityId; on: boolean }
  | { kind: 'cancelTrain'; buildingId: EntityId; index: number }
  /** Send the best available unit (idle first, nearest) to retrain here. */
  | { kind: 'retrain'; buildingId: EntityId }
  /** Send the nearest unit without it to be fitted with gear here. */
  | { kind: 'fit'; buildingId: EntityId; gear: Gear }
  /** Construction site: send the nearest free worker to help. */
  | { kind: 'addBuilder'; buildingId: EntityId }
  | { kind: 'cancelBuilding'; buildingId: EntityId }
  /** Forester's Lodge: send a worker to work there. */
  | { kind: 'sendForester'; buildingId: EntityId }
  /** Carrying units take their loads to storage… */
  | { kind: 'putAway'; unitIds: EntityId[] }
  /** …or put them down on the ground where they stand. */
  | { kind: 'putDown'; unitIds: EntityId[] }
  /** Fly another banner over your town hall. */
  | { kind: 'banner'; id: string }
  /** Scouts release their hawks. */
  | { kind: 'releaseHawk'; unitIds: EntityId[] }
  /** Tear down a finished building (the panel asks for a second click first). */
  | { kind: 'demolish'; buildingId: EntityId }
  /** Pick a new spot for the building (then click it on the map). */
  | { kind: 'move'; buildingId: EntityId }
  /** Storehouse: take / stop taking a resource. */
  | { kind: 'toggleStore'; buildingId: EntityId; resource: ResourceType }
  /** Soldiers: set a guard post or a patrol (then click the spot / points). */
  | { kind: 'post'; post: 'guard' | 'patrol'; unitIds: EntityId[] }
  /** Soldiers: attack an area (then click the spot). */
  | { kind: 'attackArea'; unitIds: EntityId[] }
  /** Town hall: call the villagers sheltering inside out (and to work). */
  | { kind: 'callOut'; buildingId: EntityId; gather: boolean }
  /** Keep only these of the group selected (a kind chip). */
  | { kind: 'selectOnly'; unitIds: EntityId[] }
  /** Stop whatever they are doing (X). */
  | { kind: 'stop'; unitIds: EntityId[] }
  /** Soldiers take up a formation (null: none). */
  | { kind: 'formation'; unitIds: EntityId[]; formation: FormationKind | null }
  /** Soldiers take a stance. */
  | { kind: 'stance'; unitIds: EntityId[]; stance: Stance };

export interface SelectionPanelEvents {
  /** A unit card was clicked. Shift = remove from selection. */
  onUnitCard: (id: EntityId, shift: boolean) => void;
  onAction: (action: PanelAction) => void;
}

export class SelectionPanel {
  readonly root: HTMLElement;
  private lastHtml = '';
  private lastInfo: SelectionInfo = { kind: 'none' };
  /** The building whose Demolish button was clicked once (the next click confirms). */
  private armed: EntityId | null = null;

  constructor(events: SelectionPanelEvents) {
    this.root = document.createElement('div');
    this.root.className = 'sel hidden';
    this.root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const card = target.closest<HTMLElement>('[data-unit-id]');
      if (card) {
        events.onUnitCard(Number(card.dataset['unitId']), e.shiftKey);
        return;
      }
      const button = target.closest<HTMLButtonElement>('[data-action]');
      if (!button || button.disabled) return;
      const buildingId = Number(button.dataset['building']);
      if (button.dataset['action'] === 'stop') {
        const ids = (button.dataset['units'] ?? '').split(',').filter(Boolean).map(Number);
        events.onAction({ kind: 'stop', unitIds: ids });
        return;
      }
      if (button.dataset['action'] === 'onlyKind' && this.lastInfo.kind === 'group') {
        const kind = button.dataset['kind'];
        events.onAction({
          kind: 'selectOnly',
          unitIds: this.lastInfo.units.filter((u) => u.kind === kind).map((u) => u.id),
        });
        return;
      }
      switch (button.dataset['action']) {
        case 'train':
          events.onAction({
            kind: 'train',
            buildingId,
            unit: button.dataset['unit'] as UnitKind,
            count: e.shiftKey ? TRAIN_BATCH : 1,
          });
          break;
        case 'cancel':
          events.onAction({ kind: 'cancelTrain', buildingId, index: Number(button.dataset['index']) });
          break;
        case 'retrain':
          events.onAction({ kind: 'retrain', buildingId });
          break;
        case 'fit':
          events.onAction({ kind: 'fit', buildingId, gear: button.dataset['gear'] as Gear });
          break;
        case 'addBuilder':
          events.onAction({ kind: 'addBuilder', buildingId });
          break;
        case 'upgrade':
          events.onAction({ kind: 'upgrade', buildingId });
          break;
        case 'cancelUpgrade':
          events.onAction({ kind: 'cancelUpgrade', buildingId });
          break;
        case 'sendScholar':
          events.onAction({ kind: 'sendScholar', buildingId });
          break;
        case 'leaveStudy':
          events.onAction({ kind: 'leaveStudy', buildingId, all: button.dataset['all'] === '1' });
          break;
        case 'openResearch':
          events.onAction({ kind: 'openResearch', buildingId });
          break;
        case 'autoBuild':
          events.onAction({
            kind: 'autoBuild',
            unitId: Number(button.dataset['unit']),
            on: button.dataset['on'] === '1',
          });
          break;
        case 'cancelBuilding':
          events.onAction({ kind: 'cancelBuilding', buildingId });
          break;
        case 'sendForester':
          events.onAction({ kind: 'sendForester', buildingId });
          break;
        case 'putAway':
        case 'putDown':
        case 'releaseHawk':
          events.onAction({
            kind: button.dataset['action'],
            unitIds: (button.dataset['units'] ?? '').split(',').map(Number),
          });
          break;
        case 'move':
          events.onAction({ kind: 'move', buildingId });
          break;
        case 'demolish':
          if (this.armed === buildingId) {
            this.armed = null;
            events.onAction({ kind: 'demolish', buildingId });
          } else {
            this.armed = buildingId;
            this.render(this.lastInfo);
          }
          break;
        case 'formation': {
          const f = button.dataset['formation'] ?? '';
          events.onAction({
            kind: 'formation',
            unitIds: (button.dataset['units'] ?? '').split(',').map(Number),
            formation: FORMATIONS.includes(f as FormationKind) ? (f as FormationKind) : null,
          });
          break;
        }
        case 'stance': {
          const st = button.dataset['stance'];
          if (st === 'aggressive' || st === 'defensive' || st === 'hold')
            events.onAction({
              kind: 'stance',
              unitIds: (button.dataset['units'] ?? '').split(',').map(Number),
              stance: st,
            });
          break;
        }
        case 'attackArea':
          events.onAction({
            kind: 'attackArea',
            unitIds: (button.dataset['units'] ?? '').split(',').map(Number),
          });
          break;
        case 'post':
          events.onAction({
            kind: 'post',
            post: button.dataset['post'] === 'patrol' ? 'patrol' : 'guard',
            unitIds: (button.dataset['units'] ?? '').split(',').map(Number),
          });
          break;
        case 'callOut':
          events.onAction({ kind: 'callOut', buildingId, gather: button.dataset['gather'] === '1' });
          break;
        case 'banner':
          events.onAction({ kind: 'banner', id: button.dataset['banner'] ?? '' });
          break;
        case 'store':
          events.onAction({
            kind: 'toggleStore',
            buildingId,
            resource: button.dataset['resource'] as ResourceType,
          });
          break;
      }
    });
  }

  render(info: SelectionInfo): void {
    this.lastInfo = info;
    if (info.kind !== 'building' || info.building.id !== this.armed) this.armed = null;
    const html = renderInfo(info, this.armed);
    if (html === this.lastHtml) return;
    // Only numbers changed (a training, building or study bar moving on): patch them into the
    // elements in place. Rebuilding the panel every few frames made it flicker and swallowed
    // clicks pressed while it rebuilt (playtest, 2026-12-30: "train worker: the UI glitches").
    const sameShape = html.replace(DIGITS, '#') === this.lastHtml.replace(DIGITS, '#');
    this.lastHtml = html;
    if (sameShape) {
      const fresh = document.createElement('template');
      fresh.innerHTML = html;
      patchNumbers(this.root, fresh.content);
    } else this.root.innerHTML = html;
    this.root.classList.toggle('hidden', html === '');
  }
}

const DIGITS = /\d+/g;

/** Copies changed text and attributes from `from` onto `to`, two trees of the same shape. */
function patchNumbers(to: Node, from: Node): void {
  if (to instanceof Element && from instanceof Element) {
    for (const a of Array.from(from.attributes))
      if (to.getAttribute(a.name) !== a.value) to.setAttribute(a.name, a.value);
  } else if (to.nodeType === Node.TEXT_NODE && to.nodeValue !== from.nodeValue) {
    to.nodeValue = from.nodeValue;
  }
  const a = to.childNodes;
  const b = from.childNodes;
  for (let i = 0; i < a.length && i < b.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x && y) patchNumbers(x, y);
  }
}

function renderInfo(info: SelectionInfo, armed: EntityId | null): string {
  switch (info.kind) {
    case 'none':
      return '';
    case 'group':
      return `
        <div class="sel-head"><h3>${info.title}</h3><span class="sel-hint">Click one to pick it · Shift-click to drop</span></div>
        ${kindChips(info.units)}
        <div class="sel-grid">${info.units.map(card).join('')}</div>
        ${cargoActions(info.units.filter((u) => u.cargo > 0))}
        ${postActions(info.units, stopButton(info.units.map((u) => u.id)))}
        ${formationActions(info)}
        ${stanceActions(
          info.units.map((u) => u.id),
          info.stances,
        )}`;
    case 'unit':
      return unitSheet(info.unit);
    case 'building':
      return buildingSheet(info.building, armed === info.building.id);
    case 'node':
      return nodeSheet(info.node);
  }
}

function portrait(kind: UnitKind, teamColor: string): string {
  switch (kind) {
    case 'miner':
      return minerPortrait(teamColor);
    case 'builder':
      return builderPortrait(teamColor);
    case 'worker':
    case 'horse':
      return workerPortrait(teamColor);
    case 'scout':
      return fighterPortrait(teamColor, 'staff', false, false);
    case 'mountedScout':
      return fighterPortrait(teamColor, 'staff', true, false);
    case 'clubman':
      return fighterPortrait(teamColor, 'club', false, false);
    case 'rider':
      return fighterPortrait(teamColor, 'club', true, false);
    case 'spearman':
      return fighterPortrait(teamColor, 'spear', false, true);
    case 'horseSpearman':
      return fighterPortrait(teamColor, 'spear', true, true);
    case 'slinger':
      return fighterPortrait(teamColor, 'sling', false, false);
    case 'horseSlinger':
      return fighterPortrait(teamColor, 'sling', true, false);
    case 'javelineer':
      return fighterPortrait(teamColor, 'javelin', false, true);
    case 'horseJavelineer':
      return fighterPortrait(teamColor, 'javelin', true, true);
  }
}

/**
 * The group's make-up as chips ("4 Clubmen"): click one to keep only that
 * kind selected (user: a better selection UI; classic RTS sub-selection).
 */
function kindChips(units: readonly UnitCard[]): string {
  const counts = new Map<UnitKind, number>();
  for (const u of units) counts.set(u.kind, (counts.get(u.kind) ?? 0) + 1);
  if (counts.size < 2) return '';
  return `<div class="sel-kinds">${[...counts]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([kind, n]) =>
        `<button class="sel-kind" data-action="onlyKind" data-kind="${kind}" ${tipAttr({ title: `Only the ${kindPlural(kind, n)}`, body: 'Keep just these selected.' })}><span class="sel-kind-icon">${portrait(kind, units.find((u) => u.kind === kind)?.teamColor ?? '#888')}</span><b>${n}</b> ${kindPlural(kind, n)}</button>`,
    )
    .join('')}</div>`;
}

const KIND_NAMES: Record<UnitKind, [string, string]> = {
  worker: ['Worker', 'Workers'],
  miner: ['Miner', 'Miners'],
  builder: ['Builder', 'Builders'],
  scout: ['Scout', 'Scouts'],
  clubman: ['Clubman', 'Clubmen'],
  spearman: ['Spearman', 'Spearmen'],
  slinger: ['Slinger', 'Slingers'],
  javelineer: ['Javelineer', 'Javelineers'],
  rider: ['Rider', 'Riders'],
  horseSpearman: ['Lancer', 'Lancers'],
  horseSlinger: ['Horse slinger', 'Horse slingers'],
  horseJavelineer: ['Horse javelineer', 'Horse javelineers'],
  mountedScout: ['Mounted scout', 'Mounted scouts'],
  horse: ['Horse', 'Horses'],
};

function kindPlural(kind: UnitKind, n: number): string {
  return KIND_NAMES[kind][n === 1 ? 0 : 1];
}

/**
 * A person's card in a group: it says what kind they are, not their name (user, 2026-12-26:
 * "easily know what is what… say what type of unit it is instead"); the name is on the hover card.
 */
function card(u: UnitCard): string {
  return `
    <button class="sel-card act-${u.activity}" data-unit-id="${u.id}" ${tipAttr({ title: `${kindPlural(u.kind, 1)} · ${u.name}`, body: u.activityLabel })}>
      <span class="sel-portrait">${portrait(u.kind, u.teamColor)}</span>
      <span class="sel-badge">${activityIcon(u.activity)}</span>
      <span class="sel-name">${kindPlural(u.kind, 1)}</span>
      ${u.hp < u.maxHp ? `<span class="sel-hp" style="--hp:${(u.hp / u.maxHp).toFixed(3)}"></span>` : ''}
      ${miniBar(u.cargo, u.capacity)}
    </button>`;
}

function unitSheet(u: UnitDetail): string {
  const icon = RESOURCE_ICONS[u.cargoResource ?? (u.kind === 'miner' ? 'stone' : 'wood')];
  return `
    <div class="sel-sheet">
      <div class="sel-big-portrait">${portrait(u.kind, u.teamColor)}</div>
      <div class="sel-body">
        <div class="sel-title"><h3>${u.name}</h3><span class="sel-role">${u.role}</span></div>
        ${healthBar({ hp: u.hp, max: u.maxHp, note: '' })}
        <div class="sel-activity act-${u.activity}">${activityIcon(u.activity)}<span>${u.activityLabel}</span></div>
        ${bar('Carrying', u.cargo, u.capacity, icon)}
        ${u.cargo > 0 ? cargoActions([u]) : ''}
        ${u.workplace ? `<div class="sel-line">At <b>${u.workplace}</b></div>` : ''}
        ${stats(u.stats)}
        ${autoBuildRow(u)}
        ${hawkRow(u)}
        ${postActions([u], stopButton([u.id]))}
        ${stanceActions([u.id], u.stances)}
        <div class="sel-line muted small">${u.hint}</div>
      </div>
    </div>`;
}

/** "To storage" / "Put down" for the units in hand that carry something. */
function cargoActions(carrying: readonly UnitCard[]): string {
  if (carrying.length === 0) return '';
  const ids = carrying.map((u) => u.id).join(',');
  const many = carrying.length > 1;
  const homeward = carrying.every((u) => u.activity === 'carrying');
  const store = homeward
    ? ''
    : `<button class="sel-action" data-action="putAway" data-units="${ids}" ${tipAttr({ title: 'To storage', body: `${many ? 'They carry their loads' : 'Carries the load'} to the nearest store with room (or right-click a store), then wait.` })}>${glyph('📦')} To storage</button>`;
  const down = `<button class="sel-action" data-action="putDown" data-units="${ids}" ${tipAttr({ title: 'Put down', body: `${many ? 'They put their loads' : 'Puts the load'} on the ground right here, as a pile, and stop. Anyone can pick it up later.` })}>${glyph('⬇')} Put down</button>`;
  const note = many ? `<span class="sel-action-note">${carrying.length} carrying</span>` : '';
  return `<div class="sel-actions">${store}${down}${note}</div>`;
}

/** Scouts after Falconry: release the hawk. */
function hawkRow(u: UnitDetail): string {
  if (u.hawk === null) return '';
  const blocked = u.hawk.blocked;
  return `<div class="sel-actions"><button class="sel-action" data-action="releaseHawk" data-units="${u.id}" ${tipAttr(
    {
      title: 'Release the hawk',
      body: `It circles overhead for ${HAWK.seconds} s while the scout stands still, seeing out to ${HAWK.sight} m. Moving the scout calls it back; then it rests ${HAWK.recharge} s.`,
      ...(blocked ? { warn: blocked } : {}),
      hotkey: 'L',
    },
  )} ${blocked ? 'disabled' : ''}>${glyph('🦅')} Release hawk<kbd>L</kbd></button></div>`;
}

/** The stance buttons (soldiers): the one they keep lit; locked until Stances is researched. */
function stanceActions(ids: readonly EntityId[], row: StanceRow | null): string {
  if (!row) return '';
  const buttons = row.options
    .map(
      (o) =>
        `<button class="sel-action sel-formation${row.current === o.stance ? ' on' : ''}" data-action="stance" data-stance="${o.stance}" data-units="${ids.join(',')}" ${tipAttr(
          { title: o.name, body: o.note },
        )} ${o.allowed ? '' : 'disabled'}>${o.name}</button>`,
    )
    .join('');
  return `<div class="sel-actions sel-formations"><span class="sel-formations-label">Stance <kbd>O</kbd></span>${buttons}</div>`;
}

/** The formation buttons (two or more soldiers): the one kept lit; again to drop it; V cycles. */
function formationActions(info: { units: readonly UnitCard[]; formations: FormationRow | null }): string {
  const row = info.formations;
  if (!row) return '';
  const ids = info.units
    .filter((u) => UNIT_DEFS[u.kind].damage > 0)
    .map((u) => u.id)
    .join(',');
  const buttons = row.options
    .map((o) => {
      const on = row.current === o.kind;
      return `<button class="sel-action sel-formation${on ? ' on' : ''}" data-action="formation" data-formation="${on ? '' : o.kind}" data-units="${ids}" ${tipAttr(
        {
          title: on ? `${o.name} (click to drop it)` : o.name,
          body: `${o.note} They march at the slowest one's pace. Right-drag on the ground to draw where the front stands and which way it faces.`,
          hotkey: 'V',
        },
      )} ${o.allowed ? '' : 'disabled'}>${o.name}</button>`;
    })
    .join('');
  return `<div class="sel-actions sel-formations"><span class="sel-formations-label">Formation</span>${buttons}</div>`;
}

/** Guard / Patrol for the soldiers among the units in hand. */
function postActions(units: readonly { id: EntityId; kind: UnitKind }[], stop: string): string {
  const soldiers = units.filter((u) => UNIT_DEFS[u.kind].damage > 0);
  if (soldiers.length === 0) return `<div class="sel-actions">${stop}</div>`;
  const ids = soldiers.map((u) => u.id).join(',');
  return `<div class="sel-actions">${stop}
    <button class="sel-action" data-action="attackArea" data-units="${ids}" ${tipAttr({ title: 'Attack area', body: 'Click a spot: they march there in formation and fight every enemy they meet on the way and round it.', hotkey: 'Z' })}>${glyph('⚔')} Attack<kbd>Z</kbd></button>
    <button class="sel-action" data-action="post" data-post="guard" data-units="${ids}" ${tipAttr({ title: 'Guard', body: 'Click a spot: they stand guard there and go for any enemy who comes near, then come back. Listed in the Rules tab.', hotkey: 'K' })}>${glyph('🛡')} Guard<kbd>K</kbd></button>
    <button class="sel-action" data-action="post" data-post="patrol" data-units="${ids}" ${tipAttr({ title: 'Patrol', body: 'Click the points of a round, right-click to finish: they walk it over and over, fighting whoever they meet. Listed in the Rules tab.', hotkey: 'J' })}>${glyph('🔁')} Patrol<kbd>J</kbd></button>
  </div>`;
}

/** Stop (X): drop the current job and stand. */
function stopButton(ids: readonly EntityId[]): string {
  return `<button class="sel-action" data-action="stop" data-units="${ids.join(',')}" ${tipAttr({ title: 'Stop', body: 'Drop what they are doing and stand where they are.', hotkey: 'X' })}>${glyph('✋')} Stop<kbd>X</kbd></button>`;
}

/** Your town hall: pick the banner flying over it (◀ name ▶ steps through the looks). */
function bannerRow(b: BuildingDetail): string {
  const c = b.banner;
  if (!c || c.options.length === 0) return '';
  const at = Math.max(
    0,
    c.options.findIndex((o) => o.id === c.current),
  );
  const step = (d: number): string =>
    c.options[(at + d + c.options.length) % c.options.length]?.id ?? c.current;
  const name = c.options[at]?.name ?? '';
  const tip = tipAttr({
    title: 'Banner',
    body: 'The flag flying over your town hall. Step through the looks.',
  });
  return `<div class="sel-actions"><span class="sel-bar-label">Banner</span>
    <button class="sel-chip" data-action="banner" data-building="${b.id}" data-banner="${step(-1)}" ${tip}>◀</button>
    <span class="sel-banner-name">${name}</span>
    <button class="sel-chip" data-action="banner" data-building="${b.id}" data-banner="${step(1)}" ${tip}>▶</button>
  </div>`;
}

/** Town hall: villagers sheltering inside (the bell), and the buttons to call them out. */
/** Who is inside, as cards (click one to select it). */
function insideRow(b: BuildingDetail): string {
  if (b.inside.length === 0) return '';
  const label = b.kind === 'watchtower' ? 'On watch' : 'Inside';
  return `<div class="sel-inside"><span class="sel-bar-label">${label} (${b.inside.length})</span><div class="sel-grid">${b.inside
    .slice(0, 12)
    .map(card)
    .join('')}</div></div>`;
}

function restingRow(b: BuildingDetail): string {
  if (b.resting === null || b.resting === 0) return '';
  return `<div class="sel-actions"><span class="sel-bar-label">${b.resting} sheltering inside</span>
    <button class="sel-action" data-action="callOut" data-building="${b.id}" data-gather="1" ${tipAttr({ title: 'Call out to work', body: 'They come out and go cutting wood at the nearest trees.' })}>${glyph('🪓')} To work</button>
    <button class="sel-action" data-action="callOut" data-building="${b.id}" data-gather="0" ${tipAttr({ title: 'Call out', body: 'They come out and wait by the door for orders.' })}>Call out</button>
  </div>`;
}

function autoBuildRow(u: UnitDetail): string {
  if (u.autoBuild === null) return '';
  const chip = (on: boolean, label: string, body: string): string =>
    `<button class="sel-chip wide ${u.autoBuild === on ? 'on' : ''}" data-action="autoBuild" data-unit="${u.id}" data-on="${on ? 1 : 0}" ${tipAttr({ title: label, body })}>${label}</button>`;
  return `<div class="sel-actions"><span class="sel-bar-label">Builds</span>${chip(true, 'Auto', 'Goes to any blueprint that needs building, by itself.')}${chip(false, 'When sent', 'Waits until you send it to a blueprint.')}</div>`;
}

function buildingSheet(b: BuildingDetail, armed: boolean): string {
  const icon =
    b.kind === 'townHall'
      ? townHallIcon(b.teamColor)
      : b.kind === 'storehouse'
        ? storehouseIcon(b.teamColor)
        : workshopIcon(b.teamColor);
  const c = b.construction;
  const body = c
    ? `${c.materials.map((m) => bar('Brought', m.delivered, m.needed, RESOURCE_ICONS[m.resource])).join('')}
       ${bar('Built', Math.round(c.progress * 100), 100, '')}
       ${
         b.enemy
           ? ''
           : `<div class="sel-actions">
         <button class="sel-action" data-action="addBuilder" data-building="${b.id}" ${tipAttr({ title: 'Add a builder', body: 'Sends the nearest free builder or worker (builders first).' })}>+ Worker</button>
         <span class="sel-action-note">${c.builders} builder${c.builders === 1 ? '' : 's'}</span>
         <button class="sel-action danger" data-action="cancelBuilding" data-building="${b.id}" ${tipAttr({ title: 'Cancel construction', body: 'Removes the blueprint. Materials already brought go back to storage.' })}>Cancel</button>
       </div>`
       }`
    : `${stats(b.stats)}${insideRow(b)}${restingRow(b)}${bannerRow(b)}${upgradeRow(b)}${studyRow(b)}${filterRow(b)}${b.trains.map((t) => trainRow(b.id, t)).join('')}${queueRow(b)}${b.retrains.map((r) => retrainRow(b.id, r)).join('')}${b.fits.map((f) => fitRow(b.id, f)).join('')}${forestryRow(b)}${demolishRow(b, armed)}`;
  return `
    <div class="sel-sheet">
      <div class="sel-big-portrait">${icon}</div>
      <div class="sel-body">
        <div class="sel-title"><h3>${b.name}</h3>${b.construction ? '<span class="sel-role">Building</span>' : ''}</div>
        ${b.health && !b.construction ? healthBar(b.health) : ''}
        <div class="sel-line muted">${b.description}</div>
        ${body}
      </div>
    </div>`;
}

function forestryRow(b: BuildingDetail): string {
  const f = b.forestry;
  if (!f) return '';
  const who = f.foresters.map((x) => `<b>${x.name}</b>: ${x.doing.toLowerCase()}`).join('<br>');
  const send = `<button class="sel-action" data-action="sendForester" data-building="${b.id}" ${f.canSend ? '' : 'disabled'} ${tipAttr({ title: 'Send a forester', body: 'The nearest free worker goes to work here: planting saplings while the woods are thin, watering young trees so they grow twice as fast. Their old job waits for them.' })}>${glyph('🌱')} ${f.foresters.length ? 'Another forester' : 'Send a forester'}</button>`;
  return `
    ${bar('Trees in range', f.trees, f.maxTrees, '')}
    <div class="sel-line muted small">${f.growing} growing · ${f.watered} watered</div>
    <div class="sel-actions">${who ? `<span class="sel-action-note">${who}</span>` : '<span class="sel-action-note bad">Idle: no forester working here</span>'}${send}</div>`;
}

function demolishRow(b: BuildingDetail, armed: boolean): string {
  const d = b.demolish;
  if (!d) return '';
  const move = b.move
    ? `<button class="sel-action" data-action="move" data-building="${b.id}" ${tipAttr({
        title: 'Move',
        body: b.move.blocked
          ? `Can't move now: ${b.move.blocked}.`
          : `Pick a new spot: it is packed up and rebuilt there. Builders bring ${Math.round(b.move.share * 100)}% of its cost and do ${Math.round(b.move.share * 100)}% of the work; it keeps its level and what it holds.`,
        ...(b.move.blocked ? { warn: b.move.blocked } : {}),
        hotkey: 'M',
      })} ${b.move.blocked ? 'disabled' : ''}><span>⇄ Move</span>${costHtml(b.move.cost)}</button>`
    : '';
  const pct = Math.round(d.share * 100);
  const tip = tipAttr({
    title: 'Demolish',
    body: `Tears it down: ${pct}% of what it cost comes back, and everything stored inside is moved out. What doesn't fit in storage is left on the ground.`,
    extra: costHtml(d.salvage),
  });
  return `
    <div class="sel-actions">${move}
      <button class="sel-action danger ${armed ? 'armed' : ''}" data-action="demolish" data-building="${b.id}" ${tip}>
        <span>${armed ? 'Click again to demolish' : glyph('⚒') + ' Demolish'}</span>${costHtml(d.salvage)}
      </button>
    </div>`;
}

function upgradeRow(b: BuildingDetail): string {
  const u = b.upgrade;
  if (!u) return '';
  const level = `<span class="sel-level">Level ${roman(u.level)}</span>`;
  if (u.progress !== null && u.next) {
    const site = u.site;
    const builders = site?.builders ?? 0;
    const note =
      builders === 0
        ? '<div class="sel-line warn small">Send builders: nobody is working on it.</div>'
        : site?.starved
          ? '<div class="sel-line warn small">Waiting for materials: none in storage.</div>'
          : '';
    return `
      ${note}
      ${(site?.materials ?? []).map((m) => bar('Brought', m.delivered, m.needed, RESOURCE_ICONS[m.resource])).join('')}
      ${bar(`Upgrading to ${roman(u.next.level)}`, Math.round(u.progress * 100), 100, '')}
      <div class="sel-actions">${level}
        <button class="sel-action" data-action="addBuilder" data-building="${b.id}" ${tipAttr({ title: 'Add a builder', body: 'Sends the nearest free builder or worker (builders first). Upgrades only move while builders work on them.' })}>+ Builder</button>
        <span class="sel-action-note">${builders} builder${builders === 1 ? '' : 's'}</span>
        <button class="sel-action danger" data-action="cancelUpgrade" data-building="${b.id}" ${tipAttr({ title: 'Cancel the upgrade', body: 'Materials already brought go back to storage.' })}>Cancel</button></div>`;
  }
  if (!u.next)
    return `<div class="sel-actions">${level}<span class="sel-action-note">Fully upgraded</span></div>`;
  const n = u.next;
  return `
    <div class="sel-actions">
      ${level}
      <button class="sel-action" data-action="upgrade" data-building="${b.id}" ${!n.locked && !n.hallNeeded ? '' : 'disabled'} ${tipAttr({ title: `Upgrade to level ${roman(n.level)}`, body: `Brings ${n.gives}. Builders bring the materials and build it: ${n.seconds} s with one.`, extra: costHtml(n.cost), ...(n.locked ? { warn: `Needs research: ${n.locked}` } : n.hallNeeded ? { warn: `Upgrade the town hall to level ${roman(n.hallNeeded)} first: nothing outgrows the hall` } : n.affordable ? {} : { warn: 'Not enough in storage yet: builders will wait for it' }) })}>
        <span>${glyph('⬆')} Upgrade to ${roman(n.level)}</span>${costHtml(n.cost)}
      </button>
    </div>`;
}

function studyRow(b: BuildingDetail): string {
  const s = b.study;
  if (!s) return '';
  const inside = s.scholars.filter((x) => x.inside).length;
  const who = s.scholars.map((x) => `<b>${x.name}</b>${x.inside ? '' : ' (on the way)'}`).join(', ');
  const send =
    s.scholars.length < s.topics.length * RESEARCH.maxPerTopic
      ? `<button class="sel-action" data-action="sendScholar" data-building="${b.id}" ${s.canSend ? '' : 'disabled'} ${tipAttr({ title: 'Send a learner', body: `Research only moves while learners study inside, and nobody goes by themselves. More learners go faster (2 learners: 1.7×, 3: 2.2×, 4: 2.5× per topic); practice makes each one faster. They go back to their work when it is done.` })}>${glyph('📜')} + Learner</button>`
      : '';
  // Learners can be taken out (playtest, 2026-12-30): the topic stays where it got to.
  const out =
    s.scholars.length > 0
      ? `<button class="sel-action" data-action="leaveStudy" data-building="${b.id}" data-all="0" ${tipAttr({ title: 'Take a learner out', body: 'The last one sent comes out and goes back to work. The study stays where it got to.' })}>− Learner</button>${
          s.scholars.length > 1
            ? `<button class="sel-action" data-action="leaveStudy" data-building="${b.id}" data-all="1" ${tipAttr({ title: 'Take all learners out', body: 'Everyone comes out and goes back to work. The study pauses where it got to and goes on when learners come back.' })}>All out</button>`
            : ''
        }`
      : '';
  // Every research building opens its own tree (user: "the buildings that allow upgrades should
  // have the button on them to go to the relevant research tree").
  const tree = `<button class="sel-action" data-action="openResearch" data-building="${b.id}" ${tipAttr({ title: 'Research tree', body: 'Opens the topics studied here: what each one does, what it costs and what it needs first.', hotkey: 'T' })}>${glyph('✎')} Research tree<kbd>T</kbd></button>`;
  if (s.topics.length === 0)
    return `<div class="sel-actions">${tree}<span class="sel-action-note">${s.slots} topic${s.slots === 1 ? '' : 's'} at a time here; send learners in once one is started.</span></div>`;
  const bars = s.topics.map((t) => bar(t.name, Math.round(t.progress * 100), 100, '')).join('');
  const note = who
    ? `<span class="sel-action-note">Studying: ${who}</span>`
    : '<span class="sel-action-note bad">Paused: no one studying</span>';
  const waiting =
    inside < s.topics.length && who
      ? `<span class="sel-action-note bad">${s.topics.length - inside} waiting</span>`
      : '';
  return `
    ${bars}
    <div class="sel-actions">${note}${waiting}${send}${out}${tree}</div>`;
}

function filterRow(b: BuildingDetail): string {
  if (!b.filter) return '';
  const chips = b.filter
    .map(
      (f) =>
        `<button class="sel-chip ${f.on ? 'on' : ''}" data-action="store" data-building="${b.id}" data-resource="${f.resource}" ${tipAttr({ title: `${f.on ? 'Stop storing' : 'Store'} ${f.resource} here`, body: 'What is already inside stays.' })}>${RESOURCE_ICONS[f.resource]}</button>`,
    )
    .join('');
  return `<div class="sel-actions"><span class="sel-bar-label">Takes</span>${chips}</div>`;
}

function trainRow(buildingId: EntityId, t: TrainOffer): string {
  const why = t.noRoom
    ? 'No room'
    : t.queueFull
      ? 'Queue full'
      : t.affordable
        ? `${t.seconds} s`
        : 'Not enough';
  const warn = t.noRoom ?? (t.queueFull ? 'Queue full' : t.affordable ? null : 'Not enough in storage');
  const ok = t.affordable && !t.queueFull && t.noRoom === null;
  return `
    <div class="sel-actions">
      <button class="sel-action" data-action="train" data-building="${buildingId}" data-unit="${t.unit}" ${ok ? '' : 'disabled'} ${tipAttr({ title: `Train ${t.label}`, body: `Comes out of the door after ${t.seconds} s. Shift-click queues ${TRAIN_BATCH}.`, extra: costHtml(t.cost), ...(warn ? { warn } : {}) })}>
        ${portrait(t.unit, '#c9b896')}<span>Train ${t.label}</span>${costHtml(t.cost)}
      </button>
      <span class="sel-action-note">${why}</span>
    </div>`;
}

function queueRow(b: BuildingDetail): string {
  if (b.queue.length === 0) return '';
  const items = b.queue
    .map(
      (q, i) => `
      <button class="sel-queue-item" data-action="cancel" data-building="${b.id}" data-index="${i}" ${tipAttr({ title: q.label, body: 'In training. Click to cancel and get the cost back.' })}>
        ${portrait(q.unit, b.teamColor)}<span class="sel-queue-fill" style="height:${Math.round(q.progress * 100)}%"></span>
      </button>`,
    )
    .join('');
  return `<div class="sel-queue"><span class="sel-bar-label">Queue</span>${items}</div>`;
}

function fitRow(buildingId: EntityId, f: FitOffer): string {
  const fitters = f.fitters
    .map(
      (t) => `
      <div class="sel-trainee">
        <span>${t.name}</span>
        <span class="sel-bar-track"><span class="sel-bar-fill" style="width:${Math.round(t.progress * 100)}%"></span></span>
        <span class="muted">${t.inside ? `${Math.round(t.progress * 100)}%` : 'on the way'}</span>
      </div>`,
    )
    .join('');
  const tip = tipAttr({
    title: `Fit a ${f.label.toLowerCase()}`,
    body: `The nearest worker without one walks in (${f.seconds} s), comes out with it and goes back to its job. It carries much more.`,
    extra: costHtml(f.cost),
    ...(f.locked
      ? { warn: `Needs research: ${f.locked}` }
      : f.candidates === 0
        ? { warn: 'Everyone has one' }
        : {}),
  });
  return `
    <div class="sel-actions">
      <button class="sel-action" data-action="fit" data-gear="${f.gear}" data-building="${buildingId}" ${f.locked || f.candidates === 0 ? 'disabled' : ''} ${tip}>
        <span>${glyph('🛷')} Fit a ${f.label.toLowerCase()}</span>${costHtml(f.cost)}
      </button>
      <span class="sel-action-note">${f.fitted} fitted${f.locked ? ` · needs ${f.locked}` : ''}</span>
    </div>${fitters}`;
}

function retrainRow(buildingId: EntityId, r: RetrainOffer): string {
  const trainees = r.trainees
    .map(
      (t) => `
      <div class="sel-trainee">
        <span>${t.name}</span>
        <span class="sel-bar-track"><span class="sel-bar-fill" style="width:${Math.round(t.progress * 100)}%"></span></span>
        <span class="muted">${t.inside ? `${Math.round(t.progress * 100)}%` : 'on the way'}</span>
      </div>`,
    )
    .join('');
  return `
    <div class="sel-actions">
      <button class="sel-action" data-action="retrain" data-building="${buildingId}" ${r.candidates > 0 && r.noRoom === null ? '' : 'disabled'} ${r.noRoom ? tipAttr({ title: `Train a ${unitKindName(r.to).toLowerCase()}`, warn: r.noRoom }) : ''}>
        ${portrait(r.to, '#c9b896')}<span>Train a ${unitKindName(r.to).toLowerCase()}</span>${costHtml(r.cost)}
      </button>
      <span class="sel-action-note">${r.noRoom ? 'No room' : r.candidates > 0 ? `${r.seconds} s · sends a ${unitKindName(r.from).toLowerCase()}` : `No free ${unitKindName(r.from).toLowerCase()}s`}</span>
    </div>
    ${trainees}`;
}

function costHtml(cost: Cost): string {
  const parts = costParts(cost);
  if (parts.length === 0) return '<span class="sel-cost">free</span>';
  return parts
    .map(([r, n]: [ResourceType, number]) => `<span class="sel-cost">${RESOURCE_ICONS[r]}${n}</span>`)
    .join('');
}

const NODE_LOOK: Record<ResourceType, { portrait: string; role: string }> = {
  wood: { portrait: TREE_ICON, role: 'Tree' },
  stone: { portrait: STONE_NODE_ICON, role: 'Stone' },
  gold: { portrait: GOLD_NODE_ICON, role: 'Gold' },
};

function nodeSheet(n: NodeDetail): string {
  const look = NODE_LOOK[n.resource];
  const who = n.growing
    ? 'Still growing: it will hold more wood. Gatherers leave saplings alone so the forest can spread.'
    : n.gatherers === 0
      ? `${n.gatheredBy} gather this.${n.resource === 'wood' ? '' : ' Train miners at a Mining Workshop.'}`
      : `${n.gatherers} gathering here.`;
  const state =
    n.rotsIn !== null
      ? n.rotsIn > 0
        ? `Lying on the ground: taken before anything new is cut. Starts to rot in ${formatGameTime(n.rotsIn)}.`
        : 'Rotting away: carry it off soon.'
      : n.resting
        ? `Resting forest: woodcutters come back once ${n.resting.of} mature trees stand here (now ${n.resting.mature}). Rules tab (U) to change.`
        : n.seedTree
          ? 'Seed tree: woodcutters leave it standing so the forest grows back. Order them to fell it if you must.'
          : n.felling !== null && n.felling > 0
            ? `Being felled (${Math.round(n.felling * 100)}%): its wood can be carried once it's down.`
            : n.felling !== null
              ? 'Fell it first: the wood is carried off once it lies on the ground.'
              : '';
  return `
    <div class="sel-sheet">
      <div class="sel-big-portrait">${look.portrait}</div>
      <div class="sel-body">
        <div class="sel-title"><h3>${n.name}</h3><span class="sel-role">${look.role}</span></div>
        ${bar('Left', n.amount, n.max, RESOURCE_ICONS[n.resource])}
        <div class="sel-line muted">${who}</div>
        ${state ? `<div class="sel-line muted">${state}</div>` : ''}
      </div>
    </div>`;
}

function bar(label: string, value: number, max: number, icon: string): string {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return `
    <div class="sel-bar">
      <span class="sel-bar-label">${icon}${label}</span>
      <span class="sel-bar-track"><span class="sel-bar-fill" style="width:${pct}%"></span></span>
      <span class="sel-bar-value">${value} / ${max}</span>
    </div>`;
}

/** Health as a bar that turns from green to red as it drops, numbers on it. */
function healthBar(h: Health): string {
  const share = h.max > 0 ? Math.max(0, Math.min(1, h.hp / h.max)) : 0;
  const tone = share > 0.6 ? 'good' : share > 0.3 ? 'warn' : 'bad';
  return `<div class="sel-health ${tone}" style="--hp:${share.toFixed(3)}"><span class="sel-health-fill"></span><span class="sel-health-text">${h.hp} / ${h.max}${h.note ? ` · ${h.note}` : ''}</span></div>`;
}

function miniBar(value: number, max: number): string {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return `<span class="sel-mini"><span style="width:${pct}%"></span></span>`;
}

function stats(list: readonly Stat[]): string {
  if (list.length === 0) return '';
  return `<dl class="sel-stats">${list.map((s) => `<div><dt>${s.label}</dt><dd>${s.value}</dd></div>`).join('')}</dl>`;
}
