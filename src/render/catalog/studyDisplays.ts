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
];
