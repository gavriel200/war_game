/**
 * How the game shows what is being studied (playtest, 2026-12-30: "it should be visible if there
 * is something being studied and what, and when, and how long it will take"). Each option shows
 * every topic being studied with its icon (the picked Topic Icon look), where, how far along and
 * how long is left, and a paused topic as paused. They differ in where that sits.
 */
import type { VariantMeta } from './types';

export interface StudyDisplayVariant extends VariantMeta {
  /** A row of chips under the top bar. */
  readonly strip: boolean;
  /** The topic's icon over each building studying it, time left under it. */
  readonly marks: boolean;
  /** A small "Now studying" list on the left, under the goals. */
  readonly ledger: boolean;
  /**
   * Round 2 (lab note, 2026-12-31: "above the building like 2, maybe also a loading line, but
   * when out of view a place where you could see all the current studying, maybe also the builds
   * and recruits going on"): the marks get a progress line, and everything going on is listed in
   * one place: a ledger on the left, a top-bar button, markers at the screen's edge, or a tray.
   */
  readonly list?: 'ledger' | 'button' | 'edges' | 'tray';
  /**
   * Round 3 (lab note on the pick, 2026-12-31: "a way to tell that something is ready or trained
   * and waiting a command, or a building finished, and also workers now waiting a command"): how
   * what is done and waiting shows.
   */
  readonly ready?: 'list' | 'toasts' | 'marks';
}

export const STUDY_DISPLAY_VARIANTS: readonly StudyDisplayVariant[] = [
  {
    id: 'study-strip',
    name: 'Study Strip',
    description:
      'A row of small chips under the top bar, one per topic being studied: its icon with progress, its name, and the time left ("paused" when no one studies it). Click a chip to fly to the building.',
    round: 1,
    strip: true,
    marks: false,
    ledger: false,
  },
  {
    id: 'building-marks',
    name: 'Over the Buildings',
    description:
      'The topic’s icon floats over each building studying it, its ring filling, the time left under it; paused, it shows the pause badge. Nothing on the HUD.',
    round: 1,
    strip: false,
    marks: true,
    ledger: false,
  },
  {
    id: 'study-ledger',
    name: 'Study Ledger',
    description:
      'A small "Now studying" list on the left under the goals: icon, topic, where, how many learners, time left or paused. Click a row to fly to the building.',
    round: 1,
    strip: false,
    marks: false,
    ledger: true,
  },
  {
    id: 'strip-and-marks',
    name: 'Strip and Marks',
    description: 'Both: the chips under the top bar, and the icons over the buildings.',
    round: 1,
    strip: true,
    marks: true,
    ledger: false,
  },
  {
    id: 'marks-and-ledger',
    name: 'Marks and "At Work" Ledger',
    description:
      'Over each building its icon with a progress line and the time left; on the left under the goals, an "At work" list of everything going on: Studying, Building, Training, each row with where, who, a progress line and the time left. Click a row to fly there.',
    round: 2,
    strip: false,
    marks: true,
    ledger: false,
    list: 'ledger',
  },
  {
    id: 'marks-and-button',
    name: 'Marks and "At Work" Button',
    description:
      'The marks with progress lines over the buildings; in the top bar a button "⚒ 5 at work" (and how many are paused). Click it and the same grouped list drops down; closed, it takes no room.',
    round: 2,
    strip: false,
    marks: true,
    ledger: false,
    list: 'button',
  },
  {
    id: 'marks-and-edges',
    name: 'Marks and Edge Markers',
    description:
      'The marks with progress lines over the buildings in view; work out of view shows as a small marker at the screen’s edge: its icon, an arrow toward it and the time left. Click one to fly there. Nothing else on the screen.',
    round: 2,
    strip: false,
    marks: true,
    ledger: false,
    list: 'edges',
  },
  {
    id: 'marks-and-tray',
    name: 'Marks and Work Tray',
    description:
      'The marks with progress lines over the buildings; a slim tray above the bottom dock with a chip for everything going on (studies, buildings, training): icon, name, a progress line and the time left.',
    round: 2,
    strip: false,
    marks: true,
    ledger: false,
    list: 'tray',
  },

  {
    id: 'button-ready-list',
    name: 'Button with Ready',
    description:
      'Your pick, and what is done: the button says "⚒ 6 at work · 4 ready" and glows while anything waits; opened, a Ready group comes first: a topic learnt, soldiers trained and waiting for orders, a building finished, workers idle. Click a row to go there (and give orders).',
    round: 3,
    strip: false,
    marks: true,
    ledger: false,
    list: 'button',
    ready: 'list',
  },
  {
    id: 'button-ready-toasts',
    name: 'Button, Ready and Notices',
    description:
      'As Button with Ready, and as each thing finishes a short notice slides in under the top bar ("Stone Store built · by the quarry") and fades after a few seconds; click it to go there.',
    round: 3,
    strip: false,
    marks: true,
    ledger: false,
    list: 'button',
    ready: 'toasts',
  },
  {
    id: 'button-ready-marks',
    name: 'Button, Ready and Done Marks',
    description:
      'As Button with Ready, and over the building itself the mark turns into a gold flag when its work is done ("Done", "Waiting" for trained soldiers, "Idle" over idle workers) until you look at it.',
    round: 3,
    strip: false,
    marks: true,
    ledger: false,
    list: 'button',
    ready: 'marks',
  },
];
