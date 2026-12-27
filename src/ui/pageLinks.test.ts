import { describe, expect, it } from 'vitest';
import { PAGES, pageLinksHtml } from './pageLinks';

describe('page links', () => {
  it('links every page from every page, marking the current one', () => {
    for (const page of PAGES) {
      const html = pageLinksHtml(page.id);
      for (const other of PAGES) expect(html).toContain(`href="${other.href}"`);
      expect(html.match(/class="here"/g)).toHaveLength(1);
    }
  });

  it('opens other pages in a new tab from the game, and the game in a new tab from the tools', () => {
    expect(pageLinksHtml('game').match(/target="_blank"/g)).toHaveLength(PAGES.length - 1);
    const lab = pageLinksHtml('lab');
    expect(lab).toContain('href="/" target="_blank"');
    expect(lab).toContain('href="/questions.html" title');
  });
});
