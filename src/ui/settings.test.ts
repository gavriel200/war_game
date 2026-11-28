import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from './settings';

describe('parseSettings', () => {
  it('gives the defaults for nothing or junk', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('not json')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('42')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid fields and replaces invalid ones', () => {
    const s = parseSettings(
      JSON.stringify({ uiScale: 1.15, edgePan: false, panSpeed: 'warp', tooltips: 'x' }),
    );
    expect(s).toEqual({ uiScale: 1.15, edgePan: false, panSpeed: 'normal', tooltips: true });
  });

  it('rejects a scale that is not offered', () => {
    expect(parseSettings(JSON.stringify({ uiScale: 3 })).uiScale).toBe(1);
  });
});
