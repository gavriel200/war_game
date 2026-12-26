/**
 * The Design Lab's sound cards (user, 2026-12-26: "improve the lab to show the music easier… I
 * need to see it better… I don't know what Place Sounds was, I didn't hear anything… show the
 * music again, all of it, from the start, even the approved ones"). In the Music and Place Sounds
 * categories each card's picture is this panel instead of a 3D scene:
 *
 * - Music: every track of the set by mood (Peace: what plays in game now; War; Victory; Defeat),
 *   each with ▶/❚❚, its time and a progress bar you can click to jump; and "Hear the switch":
 *   calm music, then the change to war music as in the game.
 * - Place Sounds: a button per place (woods, mine, builders, hall, drill yard, a fight) that loops
 *   its sounds, and a level meter that moves while it sounds.
 *
 * One thing plays at a time across all cards.
 */
import { MUSIC_SETS, type Mood, type MusicSet, PLACE_SOUND_STYLES } from '../render/catalog/sounds';
import { resolveVariant } from '../design/choices';
import {
  ambienceLevel,
  PLACES,
  type Place,
  playBlow,
  playPlace,
  type Weapon,
  WEAPON_LIST,
} from '../ui/ambience';

const TRACKS: Record<string, { title: string; by: string }> = {
  'music/The_Old_Tower_Inn.mp3': { title: 'The Old Tower Inn', by: 'RandomMind' },
  'music/The_Bards_Tale.mp3': { title: 'The Bard’s Tale', by: 'RandomMind' },
  'music/Kings_Feast_0.mp3': { title: 'King’s Feast', by: 'RandomMind' },
  'music/Battle.mp3': { title: 'Battle', by: 'RandomMind' },
  'music/War_Theme.ogg': { title: 'War Theme', by: 'Spring Spring' },
  'music/Victory.mp3': { title: 'Victory', by: 'RandomMind' },
  'music/Defeat.mp3': { title: 'Defeat', by: 'RandomMind' },
};

const MOODS: readonly { id: Mood; name: string; note: string }[] = [
  { id: 'peace', name: 'Peace', note: 'in turn, while all is calm' },
  { id: 'war', name: 'War', note: 'when fighting comes near your town' },
  { id: 'victory', name: 'Victory', note: 'once, when you win' },
  { id: 'defeat', name: 'Defeat', note: 'once, when you lose' },
];

const player = new Audio();
player.preload = 'metadata';
let playing: HTMLElement | null = null;
let placeButton: HTMLElement | null = null;

function url(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

function time(s: number): string {
  if (!Number.isFinite(s)) return '–:––';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** Stops whatever the board is playing (a track or a place). */
export function stopSounds(): void {
  player.pause();
  glyph(playing, false);
  playing?.classList.remove('on');
  playing = null;
  if (placeButton) {
    placeButton.classList.remove('on');
    placeButton = null;
    playPlace(resolveVariant(PLACE_SOUND_STYLES, ''), null);
  }
}

/** Mounts a sound card's panel in `el` for the category's variant `id`. */
export function mountSoundBoard(el: HTMLElement, category: 'music' | 'placeSounds', id: string): void {
  el.classList.add('sound-board');
  if (category === 'music') musicPanel(el, resolveVariant(MUSIC_SETS, id));
  else placePanel(el, id);
}

function musicPanel(el: HTMLElement, set: MusicSet): void {
  const rows = MOODS.map((m) => {
    const tracks = set.tracks[m.id]
      .map((path) => {
        const info = TRACKS[path] ?? { title: path, by: '' };
        return `<div class="sb-track" data-track="${path}">
          <button class="sb-play" title="Play / pause">▶</button>
          <span class="sb-name">${info.title}<small> · ${info.by}</small></span>
          <span class="sb-time">–:––</span>
          <span class="sb-bar"><span class="sb-fill"></span></span>
        </div>`;
      })
      .join('');
    return `<div class="sb-mood"><div class="sb-mood-head">${m.name}<small>${m.note}</small></div>${tracks}</div>`;
  }).join('');
  el.innerHTML = `<div class="sb-scroll">
      <button class="sb-switch" title="Calm music for 8 s, then the change to war music, as in the game">⇄ Hear the switch: peace → war</button>
      ${rows}
    </div>`;
  // Durations, read from the files.
  for (const row of el.querySelectorAll<HTMLElement>('[data-track]')) {
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = url(row.dataset['track'] ?? '');
    probe.onloadedmetadata = () => {
      const t = row.querySelector('.sb-time');
      if (t) t.textContent = time(probe.duration);
    };
  }
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    e.stopPropagation();
    if (t.closest('.sb-switch')) {
      hearSwitch(el, set);
      return;
    }
    const row = t.closest<HTMLElement>('[data-track]');
    if (!row) return;
    const bar = t.closest<HTMLElement>('.sb-bar');
    if (bar && playing === row) {
      const r = bar.getBoundingClientRect();
      player.currentTime = ((e.clientX - r.left) / r.width) * (player.duration || 0);
      return;
    }
    if (playing === row) {
      if (player.paused) void player.play();
      else player.pause();
      row.classList.toggle('on', !player.paused);
      glyph(row, !player.paused);
      return;
    }
    playTrack(row);
  });
}

/** The play button shows ❚❚ while its track plays. */
function glyph(row: HTMLElement | null, on: boolean): void {
  const b = row?.querySelector('.sb-play');
  if (b) b.textContent = on ? '❚❚' : '▶';
}

function playTrack(row: HTMLElement, at = 0): void {
  stopSounds();
  playing = row;
  row.classList.add('on');
  glyph(row, true);
  player.src = url(row.dataset['track'] ?? '');
  player.currentTime = at;
  player.volume = 0.8;
  void player.play();
}

/** Calm music, then a fade into the war music (what the game does when fighting comes). */
function hearSwitch(el: HTMLElement, set: MusicSet): void {
  const peace = el.querySelector<HTMLElement>(`[data-track="${set.tracks.peace[0] ?? ''}"]`);
  const war = el.querySelector<HTMLElement>(`[data-track="${set.tracks.war[0] ?? ''}"]`);
  if (!peace || !war) return;
  playTrack(peace);
  window.setTimeout(() => {
    if (playing !== peace) return;
    let v = player.volume;
    const fade = window.setInterval(() => {
      v -= 0.05;
      player.volume = Math.max(0, v);
      if (v <= 0) {
        window.clearInterval(fade);
        if (playing === peace) playTrack(war);
      }
    }, 100);
  }, 8000);
}

function placePanel(el: HTMLElement, id: string): void {
  const style = resolveVariant(PLACE_SOUND_STYLES, id);
  el.innerHTML = `<div class="sb-scroll">
      <div class="sb-hint">Click a place to hear it (again to stop). In the game you hear it when you zoom in close to such a place.</div>
      <div class="sb-places">${PLACES.map((p) => `<button class="sb-place" data-place="${p.id}">▶ ${p.name}</button>`).join('')}</div>
      <div class="sb-hint">A fight is heard blow by blow, as it happens. One blow of each weapon:</div>
      <div class="sb-places">${WEAPON_LIST.map((w) => `<button class="sb-place" data-weapon="${w.id}">${w.name}</button>`).join('')}</div>
      <div class="sb-meter"><span class="sb-meter-fill"></span></div>
    </div>`;
  const fill = el.querySelector<HTMLElement>('.sb-meter-fill');
  const draw = (): void => {
    if (!el.isConnected) return;
    if (fill)
      fill.style.width = `${Math.round((placeButton && el.contains(placeButton) ? ambienceLevel() : 0) * 100)}%`;
    requestAnimationFrame(draw);
  };
  draw();
  // ?sound=<place>&style=<id> (dev, headless checks with autoplay on): start it on load.
  const q = new URLSearchParams(location.search);
  const auto = el.querySelector<HTMLElement>(`[data-place="${q.get('sound') ?? ''}"]`);
  if (auto && (q.get('style') ?? PLACE_SOUND_STYLES[0]?.id) === id) {
    placeButton = auto;
    auto.classList.add('on');
    playPlace(style, (auto.dataset['place'] ?? 'wood') as Place);
  }
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    const blow = (e.target as HTMLElement).closest<HTMLElement>('[data-weapon]');
    if (blow) {
      stopSounds();
      placeButton = blow;
      playBlow(style, (blow.dataset['weapon'] ?? 'club') as Weapon);
      return;
    }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-place]');
    if (!b) return;
    if (placeButton === b) {
      stopSounds();
      return;
    }
    stopSounds();
    placeButton = b;
    b.classList.add('on');
    playPlace(style, (b.dataset['place'] ?? 'wood') as Place);
  });
}

// Progress of the playing track.
player.addEventListener('timeupdate', () => {
  if (!playing) return;
  const fill = playing.querySelector<HTMLElement>('.sb-fill');
  if (fill) fill.style.width = `${(player.currentTime / (player.duration || 1)) * 100}%`;
  const t = playing.querySelector('.sb-time');
  if (t) t.textContent = `${time(player.currentTime)} / ${time(player.duration)}`;
});
player.addEventListener('ended', () => {
  glyph(playing, false);
  playing?.classList.remove('on');
  playing = null;
});
