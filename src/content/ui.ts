// Our own shadow root, so ChatGPT's styles and redraws do not affect our UI.
import { isDark } from './page';

const CSS_TEXT = `
  :host { all: initial; }
  .layer { position: fixed; z-index: 2147483647; box-sizing: border-box; color: var(--fg);
    font: 14px/1.45 ui-sans-serif, system-ui, "Segoe UI", sans-serif;
    --bg: #fff; --fg: #0d0d0d; --soft: #6b6b6b; --hover: #0000000f; --edge: #00000014; --solid: #4f46e5; --on: #fff;
    --float: 0 0 0 1px var(--edge), 0 2px 6px #00000014, 0 12px 32px #00000029; }
  .layer.dark { --bg: #2a2a2a; --fg: #f3f3f3; --soft: #a6a6a6; --hover: #ffffff1a; --edge: #ffffff1f; --solid: #5b52ea; --on: #fff;
    --float: 0 0 0 1px var(--edge), 0 4px 10px #00000059, 0 20px 56px #000000a6; }
  svg { display: block; flex: none; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .logo { stroke: none; }
  button { font: inherit; color: inherit; border: 0; padding: 0; cursor: pointer; }
  :focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }

  .bubble { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 16px 0 11px; border-radius: 19px; font-weight: 600; color: #fff;
    background: linear-gradient(180deg, #5b52ea, #4338ca); box-shadow: inset 0 1px 0 #ffffff40, 0 0 0 1px #312e81, 0 4px 14px #4338ca73; animation: pop .16s cubic-bezier(.2, .9, .3, 1.2); transition: transform .15s; }
  .bubble:hover { transform: translateY(-2px); }
  .bubble svg { width: 20px; height: 20px; }

  .pin { z-index: 2147483646; animation: pop .16s ease-out; }
  .pin button { display: block; border-radius: 6px; background: none; transition: transform .15s; }
  .pin button:hover { transform: scale(1.15); }
  .pin svg { width: 22px; height: 22px; }

  .box > .logo { width: 24px; height: 24px; margin-bottom: 6px; }
  .box { display: flex; align-items: flex-end; gap: 10px; width: min(380px, calc(100vw - 16px)); padding: 8px 8px 8px 14px;
    background: var(--bg); border-radius: 26px; box-shadow: var(--float); animation: pop .18s cubic-bezier(.2, .9, .3, 1.1); }
  textarea { flex: 1; min-width: 0; field-sizing: content; min-height: 36px; max-height: 160px; box-sizing: border-box; resize: none;
    padding: 7px 0; border: 0; outline: 0; background: transparent; color: inherit; font-family: inherit; font-size: 15px; line-height: 22px; }
  textarea:focus-visible { outline: 0; }
  .box:has(textarea:focus-visible) { box-shadow: 0 0 0 2px var(--solid), var(--float); }
  textarea::placeholder { color: var(--soft); opacity: 1; }
  .send { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--solid); color: var(--on); transition: transform .15s; }
  .send:hover { transform: scale(1.06); }

  .answer { display: flex; flex-direction: column; overflow: hidden; width: min(400px, calc(100vw - 24px)); background: var(--bg);
    border-radius: 22px; box-shadow: var(--float); transform-origin: 50% 0; animation: open .22s cubic-bezier(.2, .8, .2, 1); }
  .bar { display: flex; align-items: center; gap: 8px; flex: none; padding: 12px 8px 6px 16px; cursor: grab; touch-action: none; user-select: none; }
  .dragging .bar { cursor: grabbing; }
  .bar > .logo { width: 22px; height: 22px; }
  .bar button { display: grid; place-items: center; flex: none; width: 30px; height: 30px; border-radius: 50%; background: transparent; color: var(--soft); }
  .bar button:hover { background: var(--hover); color: var(--fg); }
  .bar button svg { width: 16px; height: 16px; }
  .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; font-size: 15px; }
  .body { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 4px 18px 12px; font-size: 15px; line-height: 1.6;
    overflow-wrap: anywhere; user-select: text; scrollbar-width: thin; outline-offset: -2px; }
  .question { margin: 14px 0 6px; padding-top: 12px; border-top: 1px solid var(--edge); font-weight: 600; white-space: pre-wrap; }
  .turn > :first-child { margin-top: 0; } .turn > :last-child { margin-bottom: 0; }
  .turn p { margin: 0 0 10px; } .turn ul, .turn ol { margin: 0 0 10px; padding-left: 22px; } .turn li { margin: 3px 0; } .turn li p { margin: 0; }
  .turn h1, .turn h2, .turn h3, .turn h4, .turn h5, .turn h6 { margin: 14px 0 6px; font-size: 16px; line-height: 1.4; }
  .turn code { padding: 1px 5px; border-radius: 5px; background: var(--hover); font: 13px/1.5 ui-monospace, Consolas, monospace; }
  .turn pre { margin: 0 0 10px; padding: 12px; overflow: auto; border-radius: 12px; background: var(--hover); font: 13px/1.5 ui-monospace, Consolas, monospace; overflow-wrap: normal; }
  .turn blockquote { margin: 0 0 10px; padding-left: 12px; border-left: 3px solid var(--edge); color: var(--soft); }
  .turn table { display: block; overflow: auto; margin: 0 0 10px; border-collapse: collapse; font-size: 14px; }
  .turn th, .turn td { padding: 5px 10px; border: 1px solid var(--edge); text-align: left; }
  .turn a { color: inherit; text-underline-offset: 3px; }
  .turn hr { border: 0; border-top: 1px solid var(--edge); margin: 12px 0; }
  .turn.writing::after { content: ""; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--soft); animation: wait 1.1s infinite; }
  .problem { color: var(--soft); } .link { background: none; text-decoration: underline; text-underline-offset: 3px; font-weight: 600; }
  .wait { display: flex; gap: 6px; padding: 8px 0; }
  .wait i { width: 8px; height: 8px; border-radius: 50%; background: var(--soft); animation: wait 1.1s infinite ease-in-out; }
  .wait i:nth-child(2) { animation-delay: .15s; } .wait i:nth-child(3) { animation-delay: .3s; }
  .follow { display: flex; align-items: flex-end; gap: 8px; flex: none; margin: 0 10px 10px; padding: 4px 4px 4px 14px; border-radius: 22px; background: var(--hover); }
  .follow textarea { min-height: 32px; max-height: 96px; padding: 5px 0; }
  .follow .send { width: 32px; height: 32px; }

  /* Invisible but really laid out, so ChatGPT works normally inside it. */
  .frame { right: 12px; bottom: 12px; display: flex; flex-direction: column; overflow: hidden; width: min(440px, calc(100vw - 24px)); height: min(640px, calc(100vh - 24px));
    background: var(--bg); border-radius: 22px; box-shadow: var(--float); }
  :host(.retired) .layer:not(.notice) { display: none; }
  .notice { right: 24px; bottom: 96px; display: flex; align-items: center; gap: 14px; padding: 8px 8px 8px 18px; border-radius: 24px; background: var(--bg); box-shadow: var(--float); }
  .notice button { height: 34px; padding: 0 16px; border-radius: 17px; background: var(--solid); color: var(--on); font-weight: 600; }
  /* ChatGPT removes messages that are scrolled out of view, so while hidden it is very tall and nothing has to scroll.
     It is scaled down to stay inside the window, because parts outside the window are not drawn. */
  .frame:not(.shown) { opacity: 0; pointer-events: none; z-index: -1; height: 6000px; transform: scale(.08); transform-origin: 100% 100%; }
  .frame .bar { cursor: default; }
  iframe { flex: 1; width: 100%; min-height: 0; border: 0; }

  @keyframes open { from { opacity: 0; transform: scale(.94, .5); } }
  @keyframes wait { 0%, 70%, 100% { opacity: .3; } 35% { opacity: 1; } }
  @keyframes pop { from { opacity: 0; transform: translateY(6px) scale(.92); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } .layer { animation: none !important; transition: none !important; } }
`;

export const ICONS = {
  // The same picture as the extension's icon: a highlighted line and a speech bubble.
  logo: '<svg class="logo" viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" rx="22" fill="#4f46e5"/><rect x="12" y="14" width="56" height="14" rx="7" fill="#fde047"/><path fill="#fff" d="M34 38h38a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12H54L40 90V78h-6a12 12 0 0 1-12-12V50a12 12 0 0 1 12-12Z"/></svg>',
  /** Without the coloured square, for use on a coloured button. */
  spark: '<svg class="logo" viewBox="8 8 80 84" aria-hidden="true"><rect x="12" y="14" width="56" height="14" rx="7" fill="#fde047"/><path fill="#fff" d="M34 38h38a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12H54L40 90V78h-6a12 12 0 0 1-12-12V50a12 12 0 0 1 12-12Z"/></svg>',
  bin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};

const host = document.createElement('div');
const root = host.attachShadow({ mode: 'open' });
const style = document.createElement('style');
style.textContent = CSS_TEXT;
root.append(style);

let onKey: ((event: KeyboardEvent) => void) | null = null;

/** Keeps typing in our UI away from ChatGPT's own shortcuts. Must run before the page's scripts. */
export function guardKeyboard(): void {
  for (const type of ['keydown', 'keypress', 'keyup', 'paste', 'copy', 'cut', 'beforeinput', 'input']) {
    window.addEventListener(type, (event) => {
      // Esc closes our bubble wherever the focus is. All other keys outside our UI are left alone.
      const isEsc = type === 'keydown' && (event as KeyboardEvent).key === 'Escape' && onKey !== null;
      if (event.target !== host && !isEsc) return;
      event.stopImmediatePropagation();
      if (type === 'keydown') onKey?.(event as KeyboardEvent);
    }, true);
  }
}
export const setKeyHandler = (handler: typeof onKey) => { onKey = handler; };
export const isOurs = (target: EventTarget | null) => target === host;

export function mount(className: string): HTMLDivElement {
  if (!host.isConnected) document.documentElement.append(host);
  const layer = document.createElement('div');
  layer.className = `layer ${className} ${isDark() ? 'dark' : ''}`;
  root.append(layer);
  return layer;
}

/** After an update the script in an open tab can no longer reach the extension. Offers to reload the tab. */
export function watchForUpdate(): void {
  const timer = setInterval(() => {
    if (chrome.runtime?.id) return;
    clearInterval(timer);
    setKeyHandler(null);
    drawHighlight(null);
    host.classList.add('retired');
    const el = mount('notice');
    el.setAttribute('role', 'status');
    el.append('Side Window was updated');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Reload page';
    button.addEventListener('click', () => location.reload());
    el.append(button);
  }, 1000);
}

export function drawHighlight(range: Range | null): void {
  if (!range) { CSS.highlights?.delete('side-window-asking'); return; }
  const highlight = new Highlight(range);
  highlight.priority = 1; // above the saved marks
  CSS.highlights?.set('side-window-asking', highlight);
}

let marked: Range[] = [];
export function drawMarks(ranges: Range[]): void {
  if (ranges.length === marked.length && ranges.every((range, i) => range === marked[i])) return;
  marked = ranges;
  if (ranges.length) CSS.highlights?.set('side-window-marks', new Highlight(...ranges));
  else CSS.highlights?.delete('side-window-marks');
}

/** Puts a layer just below the end of the highlight, inside the window. Returns false if the highlight is out of view. */
export function placeNear(layer: HTMLElement, range: Range): boolean {
  const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
  const inView = rects.filter((r) => r.bottom > 0 && r.top < innerHeight);
  const last = inView.at(-1);
  layer.style.visibility = last ? 'visible' : 'hidden';
  if (!last) return false;
  const { offsetWidth: width, offsetHeight: height } = layer;
  const left = Math.min(Math.max(8, last.right - width / 2), innerWidth - width - 8);
  const top = Math.min(last.bottom + 8, innerHeight - height - 8);
  layer.style.left = `${left}px`;
  layer.style.top = `${top}px`;
  return true;
}

/** Takes the focus back if the hidden side chat grabs it while the user is typing. */
export function keepFocus(input: HTMLElement): void {
  input.addEventListener('blur', () => queueMicrotask(() => {
    const now = root.activeElement;
    if (input.isConnected && now instanceof HTMLIFrameElement && now.inert) input.focus({ preventScroll: true });
  }));
}

/** Below the highlight if there is room, else on the side with more room. Grows with its content up to the edge. */
export function placeBeside(el: HTMLElement, range: Range): void {
  const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
  const first = rects[0], last = rects.at(-1);
  if (!first || !last) return;
  const margin = 12, enough = 320;
  const below = innerHeight - margin - (last.bottom + 8), above = first.top - 8 - margin;
  const useBelow = below >= enough || below >= above;
  const room = Math.max(200, useBelow ? below : above);
  el.style.maxHeight = `${Math.min(520, room)}px`;
  if (useBelow) el.style.top = `${Math.max(margin, Math.min(last.bottom + 8, innerHeight - margin - room))}px`;
  else el.style.bottom = `${Math.max(margin, Math.min(innerHeight - first.top + 8, innerHeight - margin - room))}px`;
  el.style.left = `${Math.max(margin, Math.min(last.right - el.offsetWidth / 2, innerWidth - el.offsetWidth - margin))}px`;
}

export function makeDraggable(el: HTMLElement, bar: HTMLElement): void {
  bar.addEventListener('pointerdown', (down) => {
    if ((down.target as Element).closest('button')) return;
    const dx = down.clientX - el.offsetLeft, dy = down.clientY - el.offsetTop;
    bar.setPointerCapture(down.pointerId);
    el.classList.add('dragging');
    const move = (e: PointerEvent) => {
      const left = Math.max(0, Math.min(e.clientX - dx, innerWidth - el.offsetWidth));
      const top = Math.max(0, Math.min(e.clientY - dy, innerHeight - 120));
      Object.assign(el.style, { left: `${left}px`, top: `${top}px`, bottom: 'auto', maxHeight: `${Math.min(520, innerHeight - top - 12)}px` });
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('lostpointercapture', () => {
      bar.removeEventListener('pointermove', move);
      el.classList.remove('dragging');
    }, { once: true });
  });
}
