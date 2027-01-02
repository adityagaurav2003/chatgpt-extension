// Saved highlights: tinted text with a small pin beside it. Clicking one opens its doubt again.
// The site's page is not edited: the tint is a CSS highlight, and the pins are in our own layer.
import { request } from '../../shared/messages';
import type { Mark, Question } from '../../shared/types';
import { answerBlocks, chatInfo, type PageSelection, selectionFrom } from '../page';
import { drawMarks, ICONS, isOurs, mount } from '../ui';
import { findAnchor, isAt, makeAnchor } from './anchors';
import { openMark } from './answerBubble';

type Item = { mark: Mark; range: Range | null; pin: HTMLElement | null };

let chatId: string | null = null;
let items: Item[] = [];
let changed = true; // the page changed since we last looked for the highlights
const report = (error: unknown) => console.error('[Side Window]', error);

export function startMarks(): void {
  new MutationObserver(() => { changed = true; }).observe(document, { childList: true, subtree: true, characterData: true });
  setInterval(refresh, 700);
  // The user deleted the saved answers of this chat in the list of saved answers.
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = area === 'local' && chatId ? changes[`marks:${chatId}`] : undefined;
    if (!change || change.newValue !== undefined || !items.length) return;
    items.forEach((item) => item.pin?.remove());
    items = [];
    drawMarks([]);
  });
  let waiting = false;
  const moveSoon = () => {
    if (waiting || !items.length) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; items.forEach(placePin); });
  };
  window.addEventListener('scroll', moveSoon, { capture: true, passive: true });
  window.addEventListener('resize', moveSoon);
  // The tinted text itself can be clicked too.
  document.addEventListener('click', (event) => {
    if (isOurs(event.target) || !getSelection()?.isCollapsed) return;
    if ((event.target as Element).closest?.('a, button, input, textarea, [contenteditable="true"]')) return;
    const { clientX: x, clientY: y } = event;
    const hit = items.find(({ range }) => range && [...range.getClientRects()]
      .some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom));
    if (hit) open(hit);
  });
}

/** Another chat was opened. */
export function showMarks(id: string | null): void {
  items.forEach((item) => item.pin?.remove());
  items = [];
  chatId = id;
  drawMarks([]);
  if (!id) return;
  request('getMarks', { mainChatId: id }).then((marks) => {
    if (chatId !== id) return;
    const known = new Set(items.map((item) => item.mark.id));
    items.push(...marks.filter((mark) => !known.has(mark.id)).map((mark) => ({ mark, range: null, pin: null })));
    changed = true;
    refresh();
    // The page shows the name of the chat a little later.
    if (marks.length) setTimeout(() => { if (chatId === id) request('noteChat', { mainChatId: id, info: chatInfo() }).catch(report); }, 3000);
  }).catch(report);
}

/** A new chat got its ID, so its marks can be saved now. */
export function nameChat(id: string): void {
  chatId = id;
  items.forEach((item) => saveMark(item.mark));
}

/** Marks a highlight. Asking about the same words again uses the same mark. */
export function addMark({ range, answerElement }: PageSelection): Mark {
  const anchor = makeAnchor(range, answerElement);
  const same = items.find((item) => item.range?.compareBoundaryPoints(Range.START_TO_START, range) === 0 && item.mark.quote === anchor.quote);
  if (same) return same.mark;
  const mark: Mark = { id: crypto.randomUUID(), ...anchor, questions: [] };
  items.push({ mark, range: range.cloneRange(), pin: null });
  return mark;
}

export function saveMark(mark: Mark): void {
  if (!items.some((item) => item.mark === mark)) return; // removed, or of another chat
  refresh();
  if (chatId) request('saveMark', { mainChatId: chatId, mark, info: chatInfo() }).catch(report);
}

export function removeMark(mark: Mark): void {
  items.find((item) => item.mark === mark)?.pin?.remove();
  items = items.filter((item) => item.mark !== mark);
  drawMarks(items.flatMap((item) => item.range ?? []));
  if (chatId) request('dropMark', { mainChatId: chatId, id: mark.id }).catch(report);
}

/** Every question asked in this chat, oldest first, which is their order in the side chat. */
export const allQuestions = (): Question[] =>
  items.flatMap((item) => item.mark.questions).sort((a, b) => a.at - b.at);

function open({ mark, range }: Item): void {
  const selected = range && selectionFrom(range);
  if (selected) openMark(mark, selected);
}

function refresh(): void {
  if (changed) {
    changed = false;
    const lost = items.filter((item) => !item.range || !isAt(item.range, item.mark));
    if (lost.length) {
      const answers = answerBlocks();
      for (const item of lost) item.range = findAnchor(item.mark, answers);
    }
  }
  drawMarks(items.flatMap((item) => item.range ?? []));
  items.forEach(placePin);
}

const BLOCKS = 'p, pre, ul, ol, table, blockquote, h1, h2, h3, h4, h5, h6';

/** Puts the pin in the margin beside the first line of the highlight, so it covers no text. */
function placePin(item: Item): void {
  const line = item.range && [...item.range.getClientRects()].find((r) => r.width > 0 && r.height > 0);
  let block: Element | null = null;
  for (let el = item.range?.startContainer.parentElement ?? null; el && el.localName !== 'main'; el = el.parentElement) {
    if (el.matches(BLOCKS) || !block) block = el;
  }
  const middle = line ? (line.top + line.bottom) / 2 : -1;
  // Hidden when scrolled away, also behind the page's own header or prompt box.
  const seen = line && block && middle > 0 && middle < innerHeight
    ? document.elementFromPoint(Math.min(line.left + 2, innerWidth - 1), middle) : null;
  const visible = !!seen && (block!.contains(seen) || isOurs(seen));
  if (!visible) { if (item.pin) item.pin.style.display = 'none'; return; }
  if (!item.pin) {
    item.pin = mount('pin');
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = ICONS.logo;
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', () => open(item));
    item.pin.append(button);
  }
  const label = `Open your doubt: ${item.mark.questions[0]?.text ?? ''}`;
  const button = item.pin.firstElementChild as HTMLElement;
  if (button.title !== label) { button.title = label; button.setAttribute('aria-label', label); }
  Object.assign(item.pin.style, {
    display: '', top: `${middle - 11}px`, left: `${Math.max(4, block!.getBoundingClientRect().left - 30)}px`,
  });
}
