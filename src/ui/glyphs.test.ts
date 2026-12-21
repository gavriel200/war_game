import { describe, expect, it } from 'vitest';
import dockSrc from './dock.ts?raw';
import { GLYPH_SYMBOLS, glyph } from './glyphs';
import hudSrc from './hud.ts?raw';
import panelSrc from './selectionPanel.ts?raw';

describe('HUD glyphs', () => {
  it('emit the emoji and an engraved SVG for each symbol', () => {
    for (const s of GLYPH_SYMBOLS) {
      const html = glyph(s);
      expect(html).toContain(`<span class="gl-e">${s}</span>`);
      expect(html).toContain('<svg');
    }
  });

  it('cover every symbol the HUD writes with glyph()', () => {
    const used = new Set<string>();
    for (const src of [dockSrc, hudSrc, panelSrc])
      for (const m of src.matchAll(/glyph\('([^']+)'\)/g)) if (m[1]) used.add(m[1]);
    expect(used.size).toBeGreaterThan(15);
    for (const s of used) expect(GLYPH_SYMBOLS).toContain(s);
  });
});
