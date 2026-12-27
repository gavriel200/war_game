/**
 * Defense trials page (user: "run simulations… a nice way to replay it fast"; then "also make
 * the UI/UX of the simulation better"). Three parts:
 *
 * 1. What the trials found: each defense's paired gain or loss against the baseline (the same
 *    battles, seed for seed), as bars with their uncertainty, so the answer reads at a glance.
 * 2. The results table: sortable, filtered by attack, every defense's settings shown as tags;
 *    click a row for its battles (worst first), click a battle to replay it.
 * 3. The replay: the battle map with what the doctrine set up (guard posts and their reach,
 *    patrol rounds, lookouts' sight, tower reach), the bell and the call to arms as they happen,
 *    a timeline of the battle's events to jump to, and live counts. Space plays/pauses, ← → jump
 *    5 s, 1–7 set the speed, [ ] the previous/next battle in the list.
 *
 * Every trial is re-played here from (defense, attack, seed): the same battle bit for bit.
 * "Open in the game" plays it in 3D (`/?trial=…`).
 */
import { footprintOf } from '../sim/buildings';
import { BUILDING_DEFS, UNIT_DEFS } from '../sim/config';
import { ATTACKS, attackById, DEFENSES, defenseById } from '../sim/trials/doctrines';
import {
  ATTACKER_ID,
  type DefenseDoctrine,
  setupTrial,
  TOWN_ID,
  type TrialResult,
  type TrialSetup,
} from '../sim/trials/trial';
import { stepWorld } from '../sim/simulation';
import { isInside } from '../sim/world';
import { partBox } from '../sim/footprint';
import { pageLinksHtml } from '../ui/pageLinks';

const app = document.getElementById('trials');
if (!app) throw new Error('#trials missing');

app.innerHTML = `
  <header>
    <div style="float: right">${pageLinksHtml('trials')}</div>
    <h1>Defense trials</h1>
    <p>Every defense against every attack over many seeds: random sides, sizes, timings and country; the town's AI gathers and builds while it is attacked. Score = how much of the town's building health is left (100 = untouched).</p>
  </header>
  <main>
    <section class="left">
      <div class="card" id="findings"><h2>What the trials found</h2><p class="note">Loading results…</p></div>
      <div class="card">
        <div class="tabs" id="tabs"></div>
        <div id="summary"></div>
      </div>
      <div class="card" id="runs" hidden></div>
    </section>
    <section class="right">
      <div class="card replay">
        <div class="bar">
          <select id="def" title="Defense"></select><select id="atk" title="Attack"></select>
          <input id="seed" type="number" min="1" value="1" title="Seed" />
          <button id="load">Load</button>
        </div>
        <div class="title" id="title"></div>
        <div class="stage">
          <canvas id="map" width="720" height="720"></canvas>
          <div class="bell" id="bell" hidden></div>
        </div>
        <canvas id="timeline" width="720" height="34" title="Click to jump"></canvas>
        <div class="bar">
          <button id="prev" title="Previous battle ([)">⏮</button>
          <button id="back" title="Back 5 s (←)">⏪</button>
          <button id="play" title="Play / pause (space)">▶</button>
          <button id="fwd" title="On 5 s (→)">⏩</button>
          <button id="next" title="Next battle (])">⏭</button>
          <span class="speeds" id="speeds"></span>
          <span id="clock">0:00</span>
        </div>
        <div class="stats" id="stats"></div>
        <div class="legend">
          <span><i style="background:#1e50c8"></i>soldier</span><span><i style="background:#f0c860"></i>called to arms</span>
          <span><i style="background:#d8e4f0"></i>worker</span><span><i style="background:#9ad0ff"></i>scout</span>
          <span><i style="background:#e8402a"></i>attacker</span><span><b class="ring"></b>guard reach</span>
          <span><b class="dash"></b>patrol</span><span><b class="ring sight"></b>lookout sight</span>
        </div>
        <p class="note">Timeline: red = a band sets out, gold = the bell, green = all clear, orange = a building falls. Keys: space, ← →, 1–7, [ ].</p>
        <a id="open3d" target="_blank">Open this battle in the game (3D) ↗</a>
      </div>
    </section>
  </main>`;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};
const defSel = $<HTMLSelectElement>('def');
const atkSel = $<HTMLSelectElement>('atk');
const seedIn = $<HTMLInputElement>('seed');
const canvas = $<HTMLCanvasElement>('map');
const ctx = canvas.getContext('2d');
const tl = $<HTMLCanvasElement>('timeline');
const tctx = tl.getContext('2d');
const playBtn = $<HTMLButtonElement>('play');
const clock = $<HTMLElement>('clock');
const open3d = $<HTMLAnchorElement>('open3d');
const bell = $<HTMLElement>('bell');

for (const d of DEFENSES) defSel.add(new Option(d.name, d.id));
for (const a of ATTACKS) atkSel.add(new Option(a.name, a.id));

const SPEEDS = [1, 2, 4, 8, 16, 32, 64] as const;
let speed = 8;
$('speeds').innerHTML = SPEEDS.map(
  (s, i) => `<button data-speed="${s}" title="key ${i + 1}">×${s}</button>`,
).join('');
$('speeds').onclick = (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-speed]');
  if (b) setSpeed(Number(b.dataset['speed']));
};
function setSpeed(s: number): void {
  speed = s;
  for (const b of $('speeds').querySelectorAll<HTMLElement>('[data-speed]'))
    b.classList.toggle('on', Number(b.dataset['speed']) === s);
}
setSpeed(speed);

// ---------------------------------------------------------------- the defense's settings as tags

const ARMY_LABEL: Record<DefenseDoctrine['army'], string> = {
  reserve: 'reserve at hall',
  gates: 'army at gates',
  patrol: 'patrol',
  split: 'hall + gates',
  posts: 'scattered posts',
  gatesPatrol: 'gates + patrol',
};

function tags(d: DefenseDoctrine): string {
  const t: string[] = [];
  t.push(d.wall === 'none' ? 'no wall' : d.wall);
  if (d.trenches !== 'none') t.push(`trench ${d.trenches === 'all' ? 'all round' : '1 side'}`);
  t.push(d.towers.count === 0 ? 'no towers' : `${d.towers.count} towers (${d.towers.at})`);
  if (d.towers.count > 0) t.push(`${d.towerCrew} a tower`);
  t.push(ARMY_LABEL[d.army]);
  if (d.rally !== 'off') t.push(`call: ${d.rally}`);
  if (d.alarm === 'far') t.push('far bell');
  if (d.scouts > 0) t.push(`${d.scouts} scouts`);
  if (d.roads) t.push('roads');
  if (d.layout === 'spread') t.push('spread town');
  return t.map((x) => `<span class="tag">${x}</span>`).join('');
}

// ---------------------------------------------------------------- the replay

type MarkKind = 'band' | 'bell' | 'clear' | 'lost' | 'hall';

let trial: TrialSetup | null = null;
let playing = false;
/** Events of the loaded battle for the timeline: [tick, kind, label]. */
let marks: [number, MarkKind, string][] = [];
/** The battle list shown (for prev / next). */
let list: string[] = [];

const idOf = (t: TrialSetup): string => `${t.defense.id}~${t.attack.id}~${t.seed}`;

function load(defId: string, atkId: string, seed: number, toTick = 0): void {
  const d = defenseById(defId);
  const a = attackById(atkId);
  if (!d || !a) return;
  defSel.value = defId;
  atkSel.value = atkId;
  seedIn.value = String(seed);
  const same = trial && idOf(trial) === `${defId}~${atkId}~${seed}`;
  trial = setupTrial(d, a, seed);
  while (trial.world.tick < toTick) stepWorld(trial.world);
  open3d.href = `/?trial=${defId}~${atkId}&seed=${seed}`;
  $('title').innerHTML =
    `<b>${d.name}</b> vs <b>${a.name}</b> · seed ${seed} · cost ${trial.cost}<div class="tags">${tags(d)}</div>`;
  history.replaceState(
    null,
    '',
    `?${new URLSearchParams({ def: defId, atk: atkId, seed: String(seed) }).toString()}`,
  );
  if (!same) scanTimeline(d, a.id, seed);
  draw();
}

/** Plays the battle through once on the side (in slices) to mark its events on the timeline. */
function scanTimeline(d: DefenseDoctrine, atkId: string, seed: number): void {
  const a = attackById(atkId);
  if (!a) return;
  const shadow = setupTrial(d, a, seed);
  marks = shadow.world.waves.map((w, i) => [w.at, 'band', `Band ${i + 1} sets out (${w.units.length})`]);
  const key = `${d.id}~${atkId}~${seed}`;
  const alive = new Set(
    [...shadow.world.buildings.values()].filter((b) => b.owner === TOWN_ID && !b.line).map((b) => b.id),
  );
  const slice = (): void => {
    if (!trial || idOf(trial) !== key) return;
    const w = shadow.world;
    for (let i = 0; i < 400 && w.tick < shadow.endTick; i++) {
      stepWorld(w);
      for (const e of w.events)
        if (e.type === 'alarm' && e.playerId === TOWN_ID)
          marks.push([w.tick, e.ringing ? 'bell' : 'clear', e.ringing ? 'The bell rings' : 'All clear']);
      if (w.tick % 20 === 0)
        for (const id of [...alive])
          if (!w.buildings.has(id)) {
            alive.delete(id);
            marks.push([w.tick, 'lost', 'A building falls']);
          }
    }
    const hall = [...w.buildings.values()].some((b) => b.owner === TOWN_ID && b.kind === 'townHall');
    if (!hall) marks.push([w.tick, 'hall', 'The hall falls']);
    const over =
      !hall ||
      w.tick >= shadow.endTick ||
      (w.waves.every((x) => x.spawned) && ![...w.units.values()].some((u) => u.owner === ATTACKER_ID));
    drawTimeline();
    if (!over) setTimeout(slice, 0);
  };
  setTimeout(slice, 0);
}

const MARK_COLOR: Record<MarkKind, string> = {
  band: '#e8402a',
  bell: '#f0c860',
  clear: '#7ac070',
  lost: '#c87a3a',
  hall: '#ff2020',
};

function drawTimeline(): void {
  if (!tctx || !trial) return;
  const W = tl.width;
  const end = trial.endTick;
  tctx.fillStyle = '#241c15';
  tctx.fillRect(0, 0, W, tl.height);
  // Bell periods as bands.
  let ringFrom = -1;
  for (const [t, k] of [...marks].sort((a, b) => a[0] - b[0])) {
    if (k === 'bell') ringFrom = t;
    if (k === 'clear' && ringFrom >= 0) {
      tctx.fillStyle = 'rgba(240,200,96,0.18)';
      tctx.fillRect((ringFrom / end) * W, 0, ((t - ringFrom) / end) * W, tl.height);
      ringFrom = -1;
    }
  }
  for (const [t, k] of marks) {
    tctx.fillStyle = MARK_COLOR[k];
    const x = (t / end) * W;
    tctx.fillRect(
      x - 1,
      k === 'band' ? 2 : k === 'lost' || k === 'hall' ? 20 : 11,
      3,
      k === 'hall' ? 14 : 10,
    );
  }
  tctx.fillStyle = '#ffffff';
  tctx.fillRect((trial.world.tick / end) * W - 1, 0, 2, tl.height);
}

tl.onclick = (e) => {
  if (!trial) return;
  const r = tl.getBoundingClientRect();
  seek(Math.round(((e.clientX - r.left) / r.width) * trial.endTick));
};
tl.onmousemove = (e) => {
  if (!trial) return;
  const r = tl.getBoundingClientRect();
  const end = trial.endTick;
  const t = ((e.clientX - r.left) / r.width) * end;
  const near = marks.filter((m) => Math.abs(m[0] - t) < end / 90).map((m) => `${fmt(m[0])} ${m[2]}`);
  tl.title = near.length ? near.join('\n') : `${fmt(t)} · click to jump`;
};

function seek(to: number): void {
  if (!trial) return;
  const t = Math.max(0, Math.min(trial.endTick, to));
  if (t < trial.world.tick) load(trial.defense.id, trial.attack.id, trial.seed, t);
  else while (trial.world.tick < t) stepWorld(trial.world);
  draw();
}

function fmt(tick: number): string {
  const sec = Math.floor(tick / 20);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function togglePlay(on = !playing): void {
  playing = on;
  playBtn.textContent = playing ? '❚❚' : '▶';
}

function stepList(dir: 1 | -1): void {
  if (!trial || list.length === 0) return;
  const at = list.indexOf(idOf(trial));
  const next = list[(at + dir + list.length) % list.length];
  if (!next) return;
  const [d = '', a = '', s = '1'] = next.split('~');
  load(d, a, Number(s));
  togglePlay(true);
}

$('load').onclick = () => load(defSel.value, atkSel.value, Number(seedIn.value) || 1);
playBtn.onclick = () => togglePlay();
$('back').onclick = () => {
  if (trial) seek(trial.world.tick - 100);
};
$('fwd').onclick = () => {
  if (trial) seek(trial.world.tick + 100);
};
$('prev').onclick = () => stepList(-1);
$('next').onclick = () => stepList(1);
document.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (tag === 'INPUT' || tag === 'SELECT') return;
  if (e.key === ' ') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'ArrowLeft' && trial) seek(trial.world.tick - 100);
  else if (e.key === 'ArrowRight' && trial) seek(trial.world.tick + 100);
  else if (e.key === '[') stepList(-1);
  else if (e.key === ']') stepList(1);
  else if (/^[1-7]$/.test(e.key)) setSpeed(SPEEDS[Number(e.key) - 1] ?? 8);
});

// Battle map: 1 px = SCALE m round the hall.
const SCALE = 720 / 110;
const px = (x: number): number => 360 + x * SCALE;
const pz = (z: number): number => 360 - z * SCALE;

function ring(x: number, z: number, r: number, color: string, dash: number[] = []): void {
  if (!ctx) return;
  ctx.strokeStyle = color;
  ctx.setLineDash(dash);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(px(x), pz(z), r * SCALE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function polyline(points: readonly { x: number; z: number }[], close: boolean): void {
  if (!ctx) return;
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(px(p.x), pz(p.z)) : ctx.moveTo(px(p.x), pz(p.z))));
  if (close) ctx.closePath();
  ctx.stroke();
}

function draw(): void {
  if (!ctx || !trial) return;
  const w = trial.world;
  ctx.fillStyle = '#6f8a46';
  ctx.fillRect(0, 0, 720, 720);
  for (const n of w.nodes.values()) {
    ctx.fillStyle = n.kind === 'tree' ? '#3a5a2a' : '#8a867c';
    ctx.beginPath();
    ctx.arc(px(n.pos.x), pz(n.pos.z), n.kind === 'tree' ? 2 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Roads, then walls and trenches.
  for (const b of w.buildings.values()) {
    if (!b.line || !b.kind.startsWith('road')) continue;
    ctx.strokeStyle = '#b89a68';
    ctx.lineWidth = 5;
    polyline(b.line.points, false);
  }
  for (const s of w.structures) {
    ctx.strokeStyle = s.kind === 'trench' ? '#4a3220' : (s.tier ?? 1) >= 2 ? '#3a2416' : '#8a6a42';
    ctx.lineWidth = s.kind === 'trench' ? 5 : (s.tier ?? 1) >= 2 ? 4 : 2.5;
    polyline([s.from, s.to], false);
  }
  // What the doctrine set up: guard posts and their reach, patrol rounds, lookouts' sight.
  const town = w.players[TOWN_ID];
  for (const post of town?.posts ?? []) {
    const first = w.units.get(post.unitIds[0] ?? -1);
    if (post.kind === 'guard') {
      const at = post.points[0];
      if (!at) continue;
      if (first?.kind === 'scout') ring(at.x, at.z, UNIT_DEFS.scout.sight, 'rgba(154,208,255,0.8)', [4, 3]);
      else ring(at.x, at.z, post.radius, 'rgba(30,80,200,0.55)');
    } else {
      ctx.strokeStyle = 'rgba(30,80,200,0.75)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      polyline(post.points, true);
      ctx.setLineDash([]);
    }
  }
  // Buildings, shaded by the health they have left; towers with their reach.
  let hp = 0;
  let hpMax = 0;
  for (const b of w.buildings.values()) {
    if (b.line) continue;
    const max = BUILDING_DEFS[b.kind].hp * (1 + (b.level - 1) * 0.25);
    const left = max > 0 ? Math.max(0, 1 - (b.damage ?? 0) / max) : 1;
    const own = b.owner === TOWN_ID;
    if (own) {
      hp += max * left;
      hpMax += max;
    }
    if (own && b.kind === 'watchtower') ring(b.pos.x, b.pos.z, 14, 'rgba(255,255,255,0.2)');
    ctx.fillStyle = own
      ? `rgb(${Math.round(200 - left * 80)}, ${Math.round(110 + left * 80)}, ${Math.round(80 + left * 120)})`
      : '#b83a2e';
    for (const f of footprintOf(b)) {
      if (f.shape !== 'circle') {
        const box = partBox(f);
        ctx.fillRect(
          px(b.pos.x + box.minX),
          pz(b.pos.z + box.maxZ),
          (box.maxX - box.minX) * SCALE,
          (box.maxZ - box.minZ) * SCALE,
        );
      } else {
        ctx.beginPath();
        ctx.arc(px(b.pos.x + f.x), pz(b.pos.z + f.z), f.r * SCALE, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (b.kind === 'watchtower' || b.kind === 'townHall') {
      ctx.fillStyle = '#fff';
      ctx.font = '11px sans-serif';
      ctx.fillText(b.kind === 'townHall' ? 'HALL' : 'T', px(b.pos.x) - 6, pz(b.pos.z) + 4);
    }
  }
  // People.
  const called = new Set((town?.called ?? []).map((c) => c.unitId));
  let soldiers = 0;
  let foes = 0;
  let workers = 0;
  let sheltered = 0;
  for (const u of w.units.values()) {
    if (u.owner === TOWN_ID && u.kind === 'worker') {
      workers++;
      if (isInside(u)) sheltered++;
    }
    if (isInside(u)) continue;
    if (u.owner === ATTACKER_ID) foes++;
    else if (u.kind !== 'worker') soldiers++;
    ctx.fillStyle =
      u.owner === ATTACKER_ID
        ? '#e8402a'
        : u.kind === 'worker'
          ? '#d8e4f0'
          : u.kind === 'scout'
            ? '#9ad0ff'
            : called.has(u.id)
              ? '#f0c860'
              : '#1e50c8';
    ctx.beginPath();
    ctx.arc(px(u.pos.x), pz(u.pos.z), u.kind === 'worker' ? 2 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const wave of w.waves) {
    ctx.strokeStyle = wave.spawned ? 'rgba(232,64,42,0.3)' : 'rgba(232,64,42,0.9)';
    ctx.lineWidth = 3;
    polyline([wave.from, { x: wave.from.x * 0.7, z: wave.from.z * 0.7 }], false);
  }
  clock.textContent = `${fmt(w.tick)} / ${fmt(trial.endTick)}`;
  const ringing = (town?.alarmQuiet ?? -1) >= 0;
  bell.hidden = !ringing;
  bell.textContent = ringing
    ? `🔔 The bell rings${called.size ? ` · ${called.size} called to arms` : ''}`
    : '';
  const pct = hpMax > 0 ? (hp / hpMax) * 100 : 0;
  $('stats').innerHTML =
    `<div class="meter"><span style="width:${pct.toFixed(1)}%;background:hsl(${Math.round(pct * 1.2)},60%,40%)"></span><b>Town ${pct.toFixed(0)}%</b></div>` +
    `<span>Soldiers out <b>${soldiers}</b></span><span>Attackers <b>${foes}</b></span><span>Workers <b>${workers}</b> (${sheltered} inside)</span>`;
  drawTimeline();
}

function frame(): void {
  if (playing && trial && trial.world.tick < trial.endTick) {
    for (let i = 0; i < speed; i++) stepWorld(trial.world);
    draw();
  } else if (playing && trial) togglePlay(false);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- results

interface Row {
  id: string;
  name: string;
  score: number;
  hall: number;
  gathered: number;
  warned: number;
  cost: number;
  perAttack: Record<string, number>;
}

let results: TrialResult[] = [];
let filter = 'all';
let sortKey = 'score';
let sortDesc = true;

const heat = (v: number): string =>
  `<td class="heat" style="background:hsl(${Math.round(v * 1.2)},50%,30%)">${v.toFixed(0)}</td>`;

async function showResults(): Promise<void> {
  const parts = await Promise.all(
    ATTACKS.map(async (a) => {
      const res = await fetch(`/trials/part-${a.id}.json`, { cache: 'no-store' }).catch(() => null);
      return res?.ok ? ((await res.json()) as TrialResult[]) : [];
    }),
  );
  // Only results of the doctrines this build knows (an old batch may list others).
  results = parts.flat().filter((r) => defenseById(r.defense));
  if (results.length === 0) {
    $('findings').innerHTML =
      '<h2>What the trials found</h2><p>No results yet: run the batch (<code>npm run trials</code>, see docs/plans/DEFENSE_SIMS.md).</p>';
    return;
  }
  $('tabs').innerHTML = ['all', ...ATTACKS.map((a) => a.id)]
    .map(
      (id) =>
        `<button data-tab="${id}" title="${attackById(id)?.name ?? 'All attacks'}">${id === 'all' ? 'All attacks' : (attackById(id)?.name ?? id)}</button>`,
    )
    .join('');
  $('tabs').onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]');
    if (!b) return;
    filter = b.dataset['tab'] ?? 'all';
    renderTable();
  };
  renderFindings();
  renderTable();
}

/** Paired gains against the baseline (same attack and seed), with a standard error. */
function renderFindings(): void {
  const base = DEFENSES[0];
  if (!base) return;
  const key = (r: TrialResult): string => `${r.attack}~${r.seed}`;
  const baseBy = new Map(results.filter((r) => r.defense === base.id).map((r) => [key(r), r.score]));
  const gains = DEFENSES.slice(1)
    .map((d) => {
      const diffs = results
        .filter((r) => r.defense === d.id && baseBy.has(key(r)))
        .map((r) => r.score - (baseBy.get(key(r)) ?? 0));
      const n = diffs.length;
      const mean = n ? diffs.reduce((a, b) => a + b, 0) / n : 0;
      const sd = n > 1 ? Math.sqrt(diffs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
      return { d, mean, se: n ? sd / Math.sqrt(n) : 0, n };
    })
    .sort((a, b) => b.mean - a.mean);
  const span = Math.max(5, ...gains.map((g) => Math.abs(g.mean) + 2 * g.se));
  const x = (v: number): number => 50 + (v / span) * 50;
  const best = gains[0];
  const lead =
    best && best.mean - 2 * best.se > 0
      ? `<p class="lead">Best: <b>${best.d.name}</b>, +${best.mean.toFixed(1)} points of town health.</p>`
      : '<p class="lead">Nothing clearly beats the baseline.</p>';
  $('findings').innerHTML = `<h2>What the trials found</h2>
    <p>Each defense against the baseline <span class="tag">${base.name}</span> on the very same battles: points of town health kept, better (right) or worse (left). Whiskers: ±2 standard errors; one that crosses the middle line is no real difference. ${results.length} battles. Click a bar for its battles.</p>
    ${lead}
    <div class="bars">${gains
      .map((g) => {
        const lo = x(Math.min(0, g.mean));
        const hi = x(Math.max(0, g.mean));
        const sure = Math.abs(g.mean) > 2 * g.se;
        return `<div class="barrow" data-def="${g.d.id}" title="${g.d.name}: ${g.mean >= 0 ? '+' : ''}${g.mean.toFixed(1)} ± ${(2 * g.se).toFixed(1)} (${g.n} paired battles)">
          <span class="lbl">${g.d.name}</span>
          <span class="track"><span class="mid"></span>
            <span class="fill ${g.mean >= 0 ? 'up' : 'down'}${sure ? '' : ' unsure'}" style="left:${lo}%;width:${hi - lo}%"></span>
            <span class="whisker" style="left:${x(g.mean - 2 * g.se)}%;width:${x(g.mean + 2 * g.se) - x(g.mean - 2 * g.se)}%"></span>
          </span>
          <span class="val">${g.mean >= 0 ? '+' : ''}${g.mean.toFixed(1)}</span>
        </div>`;
      })
      .join('')}</div>`;
  $('findings').onclick = (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-def]');
    if (row) showRuns(row.dataset['def'] ?? '');
  };
}

function renderTable(): void {
  for (const b of $('tabs').querySelectorAll<HTMLElement>('[data-tab]'))
    b.classList.toggle('on', b.dataset['tab'] === filter);
  const shown = filter === 'all' ? results : results.filter((r) => r.attack === filter);
  const rows: Row[] = DEFENSES.map((d) => {
    const mine = shown.filter((r) => r.defense === d.id);
    const avg = (f: (r: TrialResult) => number, rs = mine): number =>
      rs.length ? rs.reduce((n, r) => n + f(r), 0) / rs.length : 0;
    const perAttack: Record<string, number> = {};
    for (const a of ATTACKS)
      perAttack[a.id] = avg(
        (r) => r.score,
        results.filter((r) => r.defense === d.id && r.attack === a.id),
      );
    const warned = mine.filter((r) => (r.warnedAt ?? -1) >= 0);
    return {
      id: d.id,
      name: d.name,
      score: avg((r) => r.score),
      hall: avg((r) => (r.hallStands ? 1 : 0)),
      gathered: avg((r) => r.gathered ?? 0),
      warned: warned.length ? avg((r) => r.warnedAt ?? 0, warned) : NaN,
      cost: avg((r) => r.cost),
      perAttack,
    };
  });
  const val = (r: Row, k: string): number => {
    if (k in r.perAttack) return r.perAttack[k] ?? 0;
    const v = (r as unknown as Record<string, unknown>)[k];
    return typeof v === 'number' && !Number.isNaN(v) ? v : Infinity;
  };
  rows.sort(
    (a, b) =>
      (sortKey === 'name' ? a.name.localeCompare(b.name) : val(a, sortKey) - val(b, sortKey)) *
      (sortDesc ? -1 : 1),
  );
  const th = (k: string, label: string, title = ''): string =>
    `<th data-sort="${k}" title="${title}" class="${sortKey === k ? (sortDesc ? 'desc' : 'asc') : ''}">${label}</th>`;
  $('summary').innerHTML =
    `<table><thead><tr>${th('name', 'Defense')}${th('score', 'Score', 'Town health kept, %')}${ATTACKS.map((a) => th(a.id, a.id, a.name)).join('')}${th('hall', 'Hall held')}${th('warned', 'Warned', 'Seconds from the first band to the bell (lower: earlier)')}${th('gathered', 'Gathered', 'Goods brought in during the battle')}${th('cost', 'Cost')}</tr></thead><tbody>${rows
      .map((r) => {
        const d = defenseById(r.id);
        return `<tr data-def="${r.id}"><td><div>${r.name}</div><div class="tags">${d ? tags(d) : ''}</div></td>${heat(r.score)}${ATTACKS.map((a) => heat(r.perAttack[a.id] ?? 0)).join('')}<td>${(r.hall * 100).toFixed(0)}%</td><td>${Number.isNaN(r.warned) ? '–' : `${r.warned.toFixed(0)} s`}</td><td>${r.gathered.toFixed(0)}</td><td>${r.cost.toFixed(0)}</td></tr>`;
      })
      .join('')}</tbody></table>`;
  $('summary').onclick = (e) => {
    const h = (e.target as HTMLElement).closest<HTMLElement>('th[data-sort]');
    if (h) {
      const k = h.dataset['sort'] ?? 'score';
      sortDesc = sortKey === k ? !sortDesc : k !== 'name';
      sortKey = k;
      renderTable();
      return;
    }
    const tr = (e.target as HTMLElement).closest<HTMLElement>('tr[data-def]');
    if (tr) showRuns(tr.dataset['def'] ?? '');
  };
}

function showRuns(id: string): void {
  const mine = results
    .filter((r) => r.defense === id && (filter === 'all' || r.attack === filter))
    .sort((a, b) => a.score - b.score);
  list = mine.map((r) => `${r.defense}~${r.attack}~${r.seed}`);
  const runs = $('runs');
  runs.hidden = false;
  runs.innerHTML = `<h2>${defenseById(id)?.name ?? id}: its battles, worst first</h2><p class="note">Click one to watch it; [ and ] step through them.</p><table><thead><tr><th>Attack</th><th>Seed</th><th>Score</th><th>Hall</th><th>Buildings lost</th><th>Soldiers lost</th><th>Workers lost</th><th>Killed</th><th>Warned</th><th>Seconds</th></tr></thead><tbody>${mine
    .map(
      (r) =>
        `<tr data-run="${r.defense}~${r.attack}~${r.seed}"><td>${r.attack}</td><td>${r.seed}</td>${heat(r.score)}<td>${r.hallStands ? 'held' : '<b class="bad">burned</b>'}</td><td>${r.buildingsLost}</td><td>${r.soldiersLost}</td><td>${r.workersLost}</td><td>${r.attackersKilled}/${r.attackers}</td><td>${(r.warnedAt ?? -1) >= 0 ? `${r.warnedAt} s` : '–'}</td><td>${r.seconds}</td></tr>`,
    )
    .join('')}</tbody></table>`;
  runs.onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('tr[data-run]');
    if (!tr) return;
    const [d = '', a = '', s = '1'] = (tr.dataset['run'] ?? '').split('~');
    load(d, a, Number(s));
    togglePlay(true);
  };
  runs.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

const q = new URLSearchParams(window.location.search);
load(
  q.get('def') ?? DEFENSES[0]?.id ?? '',
  q.get('atk') ?? 'single',
  Number(q.get('seed') ?? 1),
  Number(q.get('tick') ?? 0),
);
void showResults();
