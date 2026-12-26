/**
 * Background music (user, 2026-12-26: "find some casual medieval music for the general sound";
 * then "add event musics: on war we switch music"). The picked set (Design Lab → Music:
 * render/catalog/sounds.ts) has tracks per mood: peace and war play through theirs in turn,
 * victory and defeat once (then back to peace). A change of mood fades the old track out and
 * the new one in. Quiet under the game. Browsers allow sound only after a click or a key, so it
 * starts then. The volume lives in the settings (0 = off).
 */
import type { Mood, MusicSet } from '../render/catalog/sounds';

/** Music sits under the game: even at full setting it plays at this share. */
const LEVEL = 0.45;
const FADE_SECONDS = 2.5;

let set: MusicSet | null = null;
let audio: HTMLAudioElement | null = null;
let volume = 0.5;
let mood: Mood = 'peace';
const next: Record<Mood, number> = { peace: 0, war: 0, victory: 0, defeat: 0 };
let started = false;
let fadeTimer: number | undefined;

function target(): number {
  return volume * LEVEL;
}

/** Fades the playing track to `to` over FADE_SECONDS, then calls `done`. */
function fade(a: HTMLAudioElement, to: number, done?: () => void): void {
  window.clearInterval(fadeTimer);
  const from = a.volume;
  const steps = FADE_SECONDS * 10;
  let i = 0;
  fadeTimer = window.setInterval(() => {
    i++;
    a.volume = Math.max(0, Math.min(1, from + ((to - from) * i) / steps));
    if (i >= steps) {
      window.clearInterval(fadeTimer);
      done?.();
    }
  }, 100);
}

function trackFor(m: Mood): string | undefined {
  const list = set?.tracks[m] ?? [];
  if (list.length === 0) return undefined;
  const i = next[m] % list.length;
  next[m] = i + 1;
  return list[i];
}

function play(): void {
  const src = trackFor(mood);
  if (!src) return;
  const a = (audio ??= new Audio());
  a.src = `${import.meta.env.BASE_URL}${src}`;
  a.volume = 0;
  a.onended = () => {
    // A victory or defeat plays once, then the town goes back to peace.
    if (mood === 'victory' || mood === 'defeat') mood = 'peace';
    play();
  };
  a.play().then(
    () => fade(a, target()),
    () => {
      // Not allowed yet (no click so far): the next click or key starts it.
      started = false;
    },
  );
}

/** Uses this set of tracks (the Design Lab pick). */
export function setMusicSet(s: MusicSet): void {
  set = s;
}

/** Changes the mood: the current track fades out and one of the new mood's fades in. */
export function setMood(m: Mood): void {
  if (m === mood) return;
  mood = m;
  if (!started || !audio) return;
  const a = audio;
  fade(a, 0, () => play());
}

export function currentMood(): Mood {
  return mood;
}

/** Sets the music volume (0–1; 0 stops it). */
export function setMusicVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
  if (volume <= 0) {
    audio?.pause();
    started = false;
    return;
  }
  if (audio && started) {
    window.clearInterval(fadeTimer);
    audio.volume = target();
  }
}

function start(): void {
  if (started || volume <= 0 || !set) return;
  started = true;
  play();
}

/** Starts the music on the player's first click or key (call once). */
export function startMusicOnInput(): void {
  const go = (): void => start();
  window.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
}

/** Design Lab: plays one mood of a set now (a click started it), or stops with null. */
export function previewMusic(s: MusicSet | null, m: Mood = 'peace'): void {
  if (!s) {
    audio?.pause();
    started = false;
    return;
  }
  set = s;
  mood = m;
  volume = Math.max(volume, 0.5);
  started = true;
  play();
}
