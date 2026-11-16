/**
 * Game-style tooltips. Any element with a `data-tip` attribute (HTML,
 * built with `tipAttr`) shows a framed tooltip above it on hover, like the
 * cost/description cards in classic strategy games. One shared element,
 * event delegation on the document: no per-button listeners.
 */

/** Escapes text for use inside an HTML attribute value. */
function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export interface TipContent {
  title: string;
  /** Plain description line(s). */
  body?: string;
  /** Extra HTML (costs, stats) under the body. */
  extra?: string;
  /** Keyboard shortcut shown in the corner. */
  hotkey?: string;
  /** A warning line (e.g. "Not enough wood"). */
  warn?: string;
}

/** The tooltip's HTML (for setting `data-tip` from code). */
export function tipHtml(t: TipContent): string {
  return (
    `<div class="tip-head"><b>${t.title}</b>${t.hotkey ? `<kbd>${t.hotkey}</kbd>` : ''}</div>` +
    (t.body ? `<div class="tip-body">${t.body}</div>` : '') +
    (t.extra ? `<div class="tip-extra">${t.extra}</div>` : '') +
    (t.warn ? `<div class="tip-warn">${t.warn}</div>` : '')
  );
}

/** `data-tip="…"` attribute for an element (put it inside the tag). */
export function tipAttr(t: TipContent): string {
  return `data-tip="${escapeAttr(tipHtml(t))}"`;
}

/** Sets an element's tooltip from code (only touches the DOM when it changed). */
export function setTip(node: HTMLElement, t: TipContent): void {
  const html = tipHtml(t);
  if (node.dataset['tip'] !== html) node.dataset['tip'] = html;
}

export function installTooltips(container: HTMLElement): void {
  const tip = document.createElement('div');
  tip.className = 'tip hidden';
  container.appendChild(tip);
  let current: HTMLElement | null = null;

  const place = (target: HTMLElement): void => {
    const r = target.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    let left = r.left + r.width / 2 - t.width / 2;
    left = Math.max(8, Math.min(window.innerWidth - t.width - 8, left));
    // Above the element if there's room, else below.
    const top = r.top - t.height - 8 >= 8 ? r.top - t.height - 8 : r.bottom + 8;
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };

  let mouse = { x: -1, y: -1 };
  document.addEventListener('mousemove', (e) => (mouse = { x: e.clientX, y: e.clientY }), { passive: true });
  document.addEventListener('mouseover', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip]') ?? null;
    if (target === current) return;
    current = target;
    if (!target) {
      tip.classList.add('hidden');
      return;
    }
    tip.innerHTML = target.dataset['tip'] ?? '';
    tip.classList.remove('hidden');
    place(target);
  });
  // Panels re-render under the cursor: keep the tip in sync with its element.
  window.setInterval(() => {
    if (!current) return;
    if (!current.isConnected) {
      // Re-rendered under the cursor: pick up the new element there.
      current = document.elementFromPoint(mouse.x, mouse.y)?.closest<HTMLElement>('[data-tip]') ?? null;
      if (!current) {
        tip.classList.add('hidden');
        return;
      }
    }
    const html = current.dataset['tip'] ?? '';
    if (tip.innerHTML !== html) tip.innerHTML = html;
    place(current);
  }, 250);
}
