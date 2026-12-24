/**
 * Defense trials page (user: "run simulations… a nice way to replay it fast"): the batch results
 * (public/trials/results.json, written by the runner in sim/trials) as tables — which defense
 * holds best on average, against each attack, at what cost — and any single trial replayed as a
 * battle map, fast: the trial is re-played here from its (defense, attack, seed), the same battle
 * bit for bit. "Open in game" plays it in the real 3D game (`/?trial=…`).
 */
import { footprintOf } from '../sim/buildings';
import { BUILDING_DEFS } from '../sim/config';
import { ATTACKS, attackById, DEFENSES, defenseById } from '../sim/trials/doctrines';
import { ATTACKER_ID, setupTrial, TOWN_ID, type TrialResult, type TrialSetup } from '../sim/trials/trial';
import { stepWorld } from '../sim/simulation';
import { isInside } from '../sim/world';

const app = document.getElementById('trials');
if (!app) throw new Error('#trials missing');

app.innerHTML = `
  <header><h1>Defense trials</h1><p>Every defense against every attack over many seeds (random sides, sizes and timings). Click a row for its battles; click a battle to replay it.</p></header>
  <main>
    <section class="tables"><div id="summary">Loading results…</div><div id="runs"></div></section>
    <section class="replay">
      <div class="bar">
        <select id="def"></select><select id="atk"></select>
        <input id="seed" type="number" min="1" value="1" />
        <button id="load">Load</button>
      </div>
      <canvas id="map" width="720" height="720"></canvas>
      <div class="bar">
        <button id="play">▶</button>
        <select id="speed"><option>1</option><option>2</option><option selected>4</option><option>8</option><option>16</option><option>32</option><option>64</option></select>
        <input id="scrub" type="range" min="0" max="100" value="0" />
        <span id="clock">0:00</span>
      </div>
      <div id="status"></div>
      <a id="open3d" target="_blank">Open this battle in the game (3D) ↗</a>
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
const scrub = $<HTMLInputElement>('scrub');
const playBtn = $<HTMLButtonElement>('play');
const speedSel = $<HTMLSelectElement>('speed');
const status = $<HTMLElement>('status');
const clock = $<HTMLElement>('clock');
const open3d = $<HTMLAnchorElement>('open3d');

for (const d of DEFENSES) defSel.add(new Option(d.name, d.id));
for (const a of ATTACKS) atkSel.add(new Option(a.name, a.id));

let trial: TrialSetup | null = null;
let playing = false;

function load(defId: string, atkId: string, seed: number, toTick = 0): void {
  const d = defenseById(defId);
  const a = attackById(atkId);
  if (!d || !a) return;
  defSel.value = defId;
  atkSel.value = atkId;
  seedIn.value = String(seed);
  trial = setupTrial(d, a, seed);
  scrub.max = String(trial.endTick);
  while (trial.world.tick < toTick) stepWorld(trial.world);
  open3d.href = `/?trial=${defId}~${atkId}&seed=${seed}`;
  draw();
}

$('load').onclick = () => load(defSel.value, atkSel.value, Number(seedIn.value) || 1);
playBtn.onclick = () => {
  playing = !playing;
  playBtn.textContent = playing ? '❚❚' : '▶';
};
scrub.oninput = () => {
  if (!trial) return;
  const to = Number(scrub.value);
  if (to < trial.world.tick) load(trial.defense.id, trial.attack.id, trial.seed, to);
  else while (trial.world.tick < to) stepWorld(trial.world);
  draw();
};

// Battle map: 1 px = SCALE m round the hall.
const SCALE = 720 / 100;
const px = (x: number): number => 360 + x * SCALE;
const pz = (z: number): number => 360 - z * SCALE;

function draw(): void {
  if (!ctx || !trial) return;
  const w = trial.world;
  ctx.fillStyle = '#6f8a46';
  ctx.fillRect(0, 0, 720, 720);
  // Trees and stones (what the bands walk round).
  for (const n of w.nodes.values()) {
    ctx.fillStyle = n.kind === 'tree' ? '#3a5a2a' : '#8a867c';
    ctx.beginPath();
    ctx.arc(px(n.pos.x), pz(n.pos.z), n.kind === 'tree' ? 2 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Walls and trenches.
  for (const s of w.structures) {
    ctx.strokeStyle = s.kind === 'trench' ? '#4a3220' : (s.tier ?? 1) >= 2 ? '#3a2416' : '#8a6a42';
    ctx.lineWidth = s.kind === 'trench' ? 5 : (s.tier ?? 1) >= 2 ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(px(s.from.x), pz(s.from.z));
    ctx.lineTo(px(s.to.x), pz(s.to.z));
    ctx.stroke();
  }
  // Buildings, shaded by the health they have left.
  for (const b of w.buildings.values()) {
    if (b.line) continue;
    const max = BUILDING_DEFS[b.kind].hp * (1 + (b.level - 1) * 0.25);
    const left = max > 0 ? Math.max(0, 1 - (b.damage ?? 0) / max) : 1;
    const own = b.owner === TOWN_ID;
    ctx.fillStyle = own
      ? `rgba(${Math.round(200 - left * 80)}, ${Math.round(110 + left * 80)}, ${Math.round(80 + left * 120)}, 1)`
      : '#b83a2e';
    for (const f of footprintOf(b)) {
      if (f.shape === 'rect')
        ctx.fillRect(
          px(b.pos.x + f.minX),
          pz(b.pos.z + f.maxZ),
          (f.maxX - f.minX) * SCALE,
          (f.maxZ - f.minZ) * SCALE,
        );
      else {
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
  // People: town soldiers blue, workers pale, attackers red.
  let soldiers = 0;
  let foes = 0;
  for (const u of w.units.values()) {
    if (isInside(u)) continue;
    const town = u.owner === TOWN_ID;
    if (u.owner === ATTACKER_ID) foes++;
    else if (u.kind !== 'worker') soldiers++;
    ctx.fillStyle =
      u.owner === ATTACKER_ID ? '#e8402a' : u.kind === 'worker' ? '#d8e4f0' : town ? '#1e50c8' : '#888';
    ctx.beginPath();
    ctx.arc(px(u.pos.x), pz(u.pos.z), u.kind === 'worker' ? 2 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Where the bands come from.
  for (const wave of w.waves) {
    ctx.strokeStyle = wave.spawned ? 'rgba(232,64,42,0.35)' : 'rgba(232,64,42,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px(wave.from.x), pz(wave.from.z));
    ctx.lineTo(px(wave.from.x * 0.6), pz(wave.from.z * 0.6));
    ctx.stroke();
  }
  const sec = Math.floor(w.tick / 20);
  clock.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  scrub.value = String(w.tick);
  const hall = [...w.buildings.values()].find((b) => b.owner === TOWN_ID && b.kind === 'townHall');
  status.textContent = `${trial.defense.name} vs ${trial.attack.name}, seed ${trial.seed} · cost ${trial.cost} · hall ${hall ? 'standing' : 'BURNED'} · soldiers out ${soldiers} · attackers ${foes}`;
}

function frame(): void {
  if (playing && trial && trial.world.tick < trial.endTick) {
    const n = Number(speedSel.value);
    for (let i = 0; i < n; i++) stepWorld(trial.world);
    draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- results tables

interface Row {
  id: string;
  name: string;
  score: number;
  hall: number;
  kept: number;
  cost: number;
  perAttack: Record<string, number>;
}

async function showResults(): Promise<void> {
  // One file per attack (the batch runs them in parallel).
  const parts = await Promise.all(
    ATTACKS.map(async (a) => {
      const res = await fetch(`/trials/part-${a.id}.json`, { cache: 'no-store' }).catch(() => null);
      return res?.ok ? ((await res.json()) as TrialResult[]) : [];
    }),
  );
  const results = parts.flat();
  if (results.length === 0) {
    $('summary').innerHTML = '<p>No results yet: run the batch (see docs/plans/DEFENSE_SIMS.md).</p>';
    return;
  }
  const rows: Row[] = DEFENSES.map((d) => {
    const mine = results.filter((r) => r.defense === d.id);
    const avg = (f: (r: TrialResult) => number, rs = mine): number =>
      rs.length ? rs.reduce((n, r) => n + f(r), 0) / rs.length : 0;
    const perAttack: Record<string, number> = {};
    for (const a of ATTACKS)
      perAttack[a.id] = avg(
        (r) => r.score,
        mine.filter((r) => r.attack === a.id),
      );
    return {
      id: d.id,
      name: d.name,
      score: avg((r) => r.score),
      hall: avg((r) => (r.hallStands ? 1 : 0)),
      kept: avg((r) => r.buildingsKept),
      cost: avg((r) => r.cost),
      perAttack,
    };
  }).sort((a, b) => b.score - a.score);
  const cell = (v: number): string =>
    `<td style="background:hsl(${Math.round(v * 1.2)},55%,32%)">${v.toFixed(0)}</td>`;
  $('summary').innerHTML =
    `<table><thead><tr><th>Defense</th><th>Score</th>${ATTACKS.map((a) => `<th title="${a.name}">${a.id}</th>`).join('')}<th>Hall held</th><th>Buildings kept</th><th>Cost</th><th>Score per 100 cost</th></tr></thead><tbody>${rows
      .map(
        (r) =>
          `<tr data-def="${r.id}"><td>${r.name}</td>${cell(r.score)}${ATTACKS.map((a) => cell(r.perAttack[a.id] ?? 0)).join('')}<td>${(r.hall * 100).toFixed(0)}%</td><td>${(r.kept * 100).toFixed(0)}%</td><td>${r.cost.toFixed(0)}</td><td>${((r.score / Math.max(1, r.cost)) * 100).toFixed(1)}</td></tr>`,
      )
      .join('')}</tbody></table><p class="note">${results.length} battles.</p>`;
  $('summary').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('tr[data-def]');
    if (!tr) return;
    const id = tr.dataset['def'] ?? '';
    const mine = results.filter((r) => r.defense === id).sort((a, b) => a.score - b.score);
    $('runs').innerHTML =
      `<h3>${defenseById(id)?.name ?? id}: its battles, worst first</h3><table><thead><tr><th>Attack</th><th>Seed</th><th>Score</th><th>Hall</th><th>Lost</th><th>Soldiers lost</th><th>Killed</th><th>Seconds</th></tr></thead><tbody>${mine
        .map(
          (r) =>
            `<tr data-run="${r.defense}~${r.attack}~${r.seed}"><td>${r.attack}</td><td>${r.seed}</td>${cell(r.score)}<td>${r.hallStands ? 'held' : 'burned'}</td><td>${r.buildingsLost}</td><td>${r.soldiersLost}</td><td>${r.attackersKilled}/${r.attackers}</td><td>${r.seconds}</td></tr>`,
        )
        .join('')}</tbody></table>`;
  };
  $('runs').onclick = (e) => {
    const tr = (e.target as HTMLElement).closest<HTMLElement>('tr[data-run]');
    if (!tr) return;
    const [d = '', a = '', s = '1'] = (tr.dataset['run'] ?? '').split('~');
    load(d, a, Number(s));
    playing = true;
    playBtn.textContent = '❚❚';
  };
}

const q = new URLSearchParams(window.location.search);
load(
  q.get('def') ?? DEFENSES[2]?.id ?? '',
  q.get('atk') ?? 'pincer',
  Number(q.get('seed') ?? 1),
  Number(q.get('tick') ?? 0),
);
void showResults();
