// The only file that finds things on the page of ChatGPT or Claude. What differs between them is in site.ts.
import { type AnswerNode, plainText, readNodes, SKIP } from '../shared/answer';
import { DOUBT_LABEL } from '../shared/config';
import type { ChatInfo, Message, Question } from '../shared/types';
import { site } from './site';

const { selectors } = site;
/** Everything inside an answer that is not its text. */
const NOT_TEXT = [SKIP, ...selectors.notText].join(',');

export type PageSelection = {
  range: Range;
  highlight: string;
  answer: string;
  answerElement: HTMLElement;
  /** Where the highlight starts in the answer, from 0 to 1. */
  position: number;
};

const elementOf = (node: Node) => (node instanceof Element ? node : node.parentElement);
const textOf = (el: HTMLElement) => el.innerText ?? el.textContent ?? '';
/** The text of a message, without labels such as "Thinking" where the site marks the text itself. */
function messageText(el: HTMLElement): string {
  const list = selectors.answerText.join(',');
  const parts = list ? [...el.querySelectorAll<HTMLElement>(list)].filter((part) =>
    !part.parentElement?.closest(list) && !part.closest(selectors.notText.join(','))) : [];
  return (parts.length ? parts.map(textOf).join('\n\n') : textOf(el)).trim();
}
const EDITABLE = 'textarea, input, [contenteditable="true"], [role="textbox"]';
/** ChatGPT puts some code in a real editor inside the answer. That is not a box to type a message in. */
const inAnswer = (box: Element) => box.closest([...selectors.codeBlock, ...selectors.assistantMessage, ...selectors.notText].join(',')) !== null;
const holdsBox = (el: Element) => [...el.querySelectorAll(EDITABLE)].some((box) => !inAnswer(box));

/** The answer around a node, or null if the node is not in an answer. */
function answerAround(node: Node): HTMLElement | null {
  const el = elementOf(node);
  const box = el?.closest(EDITABLE);
  if (!el || (box && !inAnswer(box))) return null;
  const assistant = selectors.assistantMessage.join(',');
  const user = selectors.userMessage.join(',');
  if (document.querySelector(`${assistant},${user}`)) {
    const answer = el.closest<HTMLElement>(assistant);
    if (answer || el.closest(user)) return answer;
    // Parts of an answer, such as a card, can be outside the text itself but in the same turn.
    const turn = el.closest<HTMLElement>(selectors.turn.join(','));
    return turn?.querySelector(assistant) ? turn : null;
  }

  // The known names match nothing, so the site changed. Accept any text in the main area.
  const main = el.closest('main');
  if (!main || el === main || el.closest('nav, aside, header, footer')) return null;
  let block = el as HTMLElement;
  while (block.parentElement && block.parentElement !== main && !holdsBox(block.parentElement)) {
    block = block.parentElement;
  }
  return block;
}

/** The elements that hold answers, or the whole main area if the site changed. */
export function answerBlocks(): Element[] {
  const known = messagesOf(selectors.assistantMessage);
  if (!known.length) return [...document.querySelectorAll('main')];
  // The turns too, for highlights outside the text of an answer. The text itself comes first.
  return [...known, ...messagesOf(selectors.turn)];
}

export function readSelection(): PageSelection | null {
  const selection = getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  return selectionFrom(selection.getRangeAt(0), selection.toString());
}

export function selectionFrom(original: Range, highlight = original.toString()): PageSelection | null {
  const range = original.cloneRange();
  const answer = answerAround(range.startContainer);
  if (!answer) return null;
  if (!answer.contains(range.endContainer)) {
    range.setEnd(answer, answer.childNodes.length);
    highlight = range.toString();
  }
  highlight = highlight.trim();
  if (!highlight) return null;

  const before = new Range();
  before.setStart(answer, 0);
  before.setEnd(range.startContainer, range.startOffset);
  const position = before.toString().length / Math.max(1, answer.textContent?.length ?? 1);
  return { range, highlight, answer: messageText(answer), answerElement: answer, position };
}

/** Every message loaded on the page, and which one holds the highlight. */
export function readChat({ answer, answerElement }: PageSelection): { messages: Message[]; index: number } {
  const assistant = selectors.assistantMessage.join(',');
  const elements = [...document.querySelectorAll<HTMLElement>([assistant, ...selectors.userMessage].join(','))]
    .filter((el) => el === answerElement || messageText(el));
  const index = elements.indexOf(answerElement);
  if (index === -1) return { messages: [{ role: 'assistant', text: answer }], index: 0 };
  const messages = elements.map((el): Message =>
    ({ role: el.matches(assistant) ? 'assistant' : 'user', text: messageText(el) }));
  return { messages, index };
}

/** The lasting ID of the chat in the address, or null for new and temporary chats. */
export function chatIdOf(path: string): string | null {
  const [, id = ''] = path.split(site.chatPath);
  return id.match(/^[0-9a-f]{8}-[0-9a-f-]{20,}/i)?.[0] ?? null;
}

/** The name and address of the open chat. The name is empty if the page does not say it yet. */
export function chatInfo(): ChatInfo {
  const title = document.title.replace(new RegExp(`\\s+[-–|]\\s+${site.name}$`), '').trim();
  return { title: [site.name, 'New chat', 'Untitled'].includes(title) ? '' : title, url: location.origin + location.pathname };
}

/** The rows of a chat in the list on the left. One selector each, so that an outdated one does no harm. */
export const chatRows = (id: string) => (/^[0-9a-f-]+$/i.test(id) ? selectors.chatRow.map((s) => s.replaceAll('{id}', id)) : []);

/** The chat that a click in the list on the left was about, or null. */
export function chatOfRow(el: Element): string | null {
  const ids = selectors.chatRowId.join(',');
  const row = el.closest(ids) ?? el.closest(selectors.chatRowWhole.join(','))?.querySelector(ids);
  const id = row?.getAttribute('data-sidebar-archive-chatgpt-id') ?? row?.getAttribute('href') ?? '';
  return chatIdOf(id.includes('/') ? id : site.chatPath + id);
}

const DIALOG = '[role="dialog"], [role="alertdialog"]';
export const inPopup = (el: Element) => el.closest(`${DIALOG}, [role="menu"]`) !== null;

/** Whether this click confirms that a chat is deleted for good. */
export function confirmsDelete(el: Element): boolean {
  if (el.closest(selectors.deleteConfirm.join(','))) return true;
  const button = el.closest(site.deleteButton);
  return !!button?.closest(DIALOG) && /^delete( chat)?$/i.test(button.textContent?.trim() ?? '');
}

const isVisible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 5 && r.height > 5 && getComputedStyle(el).visibility !== 'hidden';
};

export function findPromptBox(): HTMLElement | null {
  const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => isVisible(el) && !inAnswer(el));
  const known = selectors.promptBox.flatMap(visible)[0];
  if (known) return known;
  const textbox = visible('[contenteditable="true"][role="textbox"]')[0];
  if (textbox) return textbox;
  // Last resort: the largest editable box in the lower part of the window, or anywhere.
  const all = visible('[contenteditable="true"], textarea');
  const low = all.filter((el) => el.getBoundingClientRect().bottom > innerHeight / 2);
  const area = (el: Element) => el.getBoundingClientRect().width * el.getBoundingClientRect().height;
  return (low.length ? low : all).sort((a, b) => area(b) - area(a))[0] ?? null;
}

/** A message of the site that lies over the page, such as the one shown before the first temporary chat. */
export const hasNotice = () => firstVisible(selectors.notice) !== null;

const firstVisible = (list: string[]) =>
  list.flatMap((s) => [...document.querySelectorAll<HTMLElement>(s)]).find(isVisible) ?? null;

export const isWriting = () => firstVisible(selectors.stopButton) !== null;
export function findSendButton(): HTMLElement | null {
  const button = firstVisible(selectors.sendButton);
  const off = button?.matches(':disabled, [aria-disabled="true"]') || button?.matches(selectors.stopButton.join(','));
  return off ? null : button;
}

export function readBox(box: HTMLElement): string {
  return box instanceof HTMLTextAreaElement ? box.value : textOf(box);
}

const messagesOf = (list: string[]) => [...document.querySelectorAll<HTMLElement>(list.join(','))];
const squash = (s: string) => s.replace(/\s+/g, '');
/** The label ChatGPT puts under a long message that it has folded. */
const FOLD_LABEL = /^show (more|less)$/i;
const OUTSIDE = `${EDITABLE}, form, nav, aside, header, footer`;

export const userMessages = () => messagesOf(selectors.userMessage);

/** The newest message on the page that holds this prompt. */
export function findQuestion(prompt: string): HTMLElement | null {
  const opening = squash(prompt.trim().split('\n')[0] ?? '').slice(0, 30);
  const known = userMessages().at(-1);
  if (known && squash(known.textContent ?? '').includes(opening)) return known;

  // The known names do not work, so look for the words themselves.
  let found: HTMLElement | null = null;
  const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const parent = walker.currentNode.parentElement;
    if (parent && squash(walker.currentNode.textContent ?? '').startsWith(opening) && !parent.closest(OUTSIDE)) found = parent;
  }
  // Grow from the first line to the whole message.
  const ending = squash(prompt).slice(-20);
  for (let el = found; el && el.localName !== 'main' && el !== document.body; el = el.parentElement) {
    if (squash(el.textContent ?? '').includes(ending)) return el;
  }
  return found?.closest<HTMLElement>(selectors.turn.join(',')) ?? found; // the end is cut off
}

/** One question in the side chat and its answer. */
export type Exchange = { key: string; text: string; nodes: AnswerNode[] };

/** The questions on the page now. In a long chat the site keeps only the ones near the visible part. */
export function readExchanges(questions: Question[]): Exchange[] {
  const known = userMessages();
  const messages = known.length ? known : questionsByText(questions);
  return messages.map((el, i) => {
    const text = squash(el.textContent ?? '');
    const nodes = answerAfter(el, messages[i + 1]);
    return { key: el.closest('[data-turn-key]')?.getAttribute('data-turn-key') ?? text + plainText(nodes), text, nodes };
  });
}

/** The answers by question ID. Both lists must be in the order the questions were asked. */
export function matchAnswers(questions: Question[], exchanges: Exchange[]): Map<string, AnswerNode[]> {
  const answers = new Map<string, AnswerNode[]>();
  let next = 0;
  for (const { id, text, quote } of questions) {
    const words = squash(quote ? DOUBT_LABEL + text : text);
    const at = exchanges.findIndex((exchange, i) => {
      if (i < next || !exchange.text.includes(words.slice(0, 150))) return false;
      // A follow-up is nothing but its own words, apart from a label or button of the page.
      return quote ? exchange.text.includes(quote) : exchange.text.length - words.length < 40;
    });
    if (at === -1) continue;
    next = at + 1;
    answers.set(id, exchanges[at]!.nodes);
  }
  return answers;
}

/** Scrolls the chat by whole screens, so that the site loads other messages. Returns false at the end. */
export function scrollChat(screens: number): boolean {
  for (let el = userMessages()[0]?.parentElement; el; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 10 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    const before = el.scrollTop;
    el.scrollBy({ top: screens * el.clientHeight * 0.8, behavior: 'instant' });
    return Math.abs(el.scrollTop - before) > 1;
  }
  return false;
}

/** Finds our questions by their words, for when the known names do not work. */
function questionsByText(questions: Question[]): HTMLElement[] {
  const found = new Set<HTMLElement>();
  const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = squash(walker.currentNode.textContent ?? '');
    const parent = walker.currentNode.parentElement;
    if (!text || !parent || parent.closest(OUTSIDE)) continue;
    if (questions.some((q) => !q.quote && text === squash(q.text))) found.add(parent);
    const doubts = questions.filter((q) => q.quote && text.startsWith(squash(DOUBT_LABEL + (q.text.split('\n')[0] ?? '')).slice(0, 30)));
    if (!doubts.length) continue;
    // Grow from the first line until the highlighted text is included too.
    let el: HTMLElement | null = parent;
    const whole = (e: HTMLElement) => doubts.some((q) => squash(e.textContent ?? '').includes(q.quote!));
    while (el && el.localName !== 'main' && !whole(el)) el = el.parentElement;
    found.add(el && el.localName !== 'main' ? el : parent);
  }
  return [...found];
}

/** ChatGPT draws long code bit by bit, but usually keeps all of it in an attribute. */
function codeOf(el: Element): string | null {
  if (!selectors.codeBlock.some((s) => el.matches(s))) return null;
  const whole = el.getAttribute('data-chatgpt-copy-code') ?? el.getAttribute('data-markdown-copy-text');
  if (whole !== null) return whole;
  const lines = [...el.querySelectorAll('.cm-line')];
  return lines.length ? lines.map((line) => line.textContent).join('\n') : el.querySelector('code')?.textContent ?? null;
}

/** The last answer on the page, for when its question was scrolled away and removed. */
export function newestAnswer(): AnswerNode[] {
  const answers = messagesOf(selectors.assistantMessage);
  const last = answers.at(-1);
  if (!last) return [];
  const turn = last.closest(selectors.turn.join(','));
  return answers.filter((el) => el === last || (turn && turn.contains(el))).flatMap((el) => readNodes(el, codeOf, NOT_TEXT));
}

/** What the site has written after the given message so far, up to the message `until`. */
export function answerAfter(question: HTMLElement, until?: HTMLElement): AnswerNode[] {
  const following = (list: string[]) => messagesOf(list).filter((el) =>
    question.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING
    && (!until || (until.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING && !el.contains(until))));
  const read = (els: Element[]) => {
    const nodes = els
      .filter((el) => !el.matches(`${OUTSIDE}, ${NOT_TEXT}`) && !holdsBox(el))
      .filter((el) => !els.some((other) => other !== el && other.contains(el))) // nested ones would be read twice
      .flatMap((el) => readNodes(el, codeOf, NOT_TEXT));
    const text = plainText(nodes).trim();
    return text && !FOLD_LABEL.test(text) ? nodes : null;
  };
  const known = read(following(selectors.assistantMessage)) ?? read(following(selectors.turn));
  if (known) return known;
  // The known names work, so the answer has not started. Other text here is only a time or a "Thinking" label.
  if (question.matches(selectors.userMessage.join(','))) return [];
  // Last resort: the nearest text that comes after the question.
  for (let el: Element | null = question; el && el.localName !== 'main' && el !== document.body; el = el.parentElement) {
    const after: Element[] = [];
    for (let next = el.nextElementSibling; next && !(until && next.contains(until)); next = next.nextElementSibling) after.push(next);
    const nodes = read(after);
    if (nodes) return nodes;
  }
  return [];
}

/** Counts only, for error messages. */
export const describePage = () =>
  `${userMessages().length} questions, ${messagesOf(selectors.assistantMessage).length} answers, ${messagesOf(selectors.turn).length} turns`;

export function isDark(): boolean {
  const mode = document.documentElement.dataset.mode; // Claude says it here
  if (mode === 'dark' || mode === 'light') return mode === 'dark';
  for (const el of [document.body, document.documentElement]) {
    const [r = 0, g = 0, b = 0, alpha = 1] = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
    if (alpha > 0) return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  }
  return matchMedia('(prefers-color-scheme: dark)').matches;
}
