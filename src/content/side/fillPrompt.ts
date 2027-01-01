import { request } from '../../shared/messages';
import type { Doubt } from '../../shared/types';
import { plainText } from '../../shared/answer';
import { withFocus } from './stayQuiet';
import { answerAfter, chatIdOf, describePage, findPromptBox, findQuestion, findSendButton, hasNotice, isWriting, newestAnswer, readBox, userMessages } from '../page';
import { site } from '../site';

const CHUNK = 2000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const squash = (s: string) => s.replace(/\s+/g, '');

/** Splits inside words, so that no space or line break is lost where two pieces meet. */
export function split(text: string): string[] {
  const parts: string[] = [];
  let from = 0;
  while (text.length - from > CHUNK) {
    let to = from + CHUNK;
    while (to > from + 1 && !/^[\x21-\x7e]{2}$/.test(text.slice(to - 1, to + 1))) to--;
    if (to === from + 1) to = from + CHUNK;
    parts.push(text.slice(from, to));
    from = to;
  }
  parts.push(text.slice(from));
  return parts;
}

/** Returns true if the page handled the paste itself. */
function paste(box: HTMLElement, text: string): boolean {
  const data = new DataTransfer();
  data.setData('text/plain', text);
  return !box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
}

/** Types the prompt into the box. Returns a short description for the error message, in case it fails. */
async function insert(prompt: string, attempt: number): Promise<string> {
  return withFocus(async () => {
    findPromptBox()?.focus({ preventScroll: true });
    await sleep(50);
    const box = findPromptBox(); // again, as focusing can replace the box
    if (!box) return 'no box';
    if (document.activeElement !== box) box.focus({ preventScroll: true });
    const focused = document.activeElement === box;
    let taken = false;
    let way = 'paste';
    if (box.isContentEditable && attempt <= 2) {
      // Paste events, because inserted line breaks can look like Enter, and Enter sends.
      // Small pieces, because the site may turn one large paste into an attachment.
      for (const [i, part] of split(prompt).entries()) {
        taken = paste(box, part) || taken;
        if (i > 0) continue;
        await sleep(50);
        if (!squash(readBox(box))) break;
      }
    } else {
      way = 'insert';
      const flat = box.isContentEditable ? prompt.replace(/\s*\n\s*/g, ' ') : prompt;
      taken = document.execCommand('insertText', false, flat);
    }
    await sleep(50);
    const size = box.getBoundingClientRect();
    return [`${box.localName}#${box.id}`, `${Math.round(size.width)}x${Math.round(size.height)}`, way, taken ? 'taken' : 'ignored',
      focused ? 'focused' : 'no focus', `${readBox(box).length}/${prompt.length}`].join(', ');
  });
}

/** Asks the waiting doubts one by one. */
let running = false;
let again = false;
export async function askWaiting(): Promise<void> {
  again = true;
  if (running) return;
  running = true;
  try {
    while (again) {
      again = false;
      for (let doubt = await request('nextDoubt', {}); doubt; doubt = await request('nextDoubt', {})) {
        const follow = await deliver(doubt);
        // Removed before following the answer, so a reload of the side chat can never send it twice.
        await request('doubtDone', {});
        await follow?.();
      }
    }
  } finally { running = false; }
}

const problem = (id: string, text: string) => request('progress', { kind: 'problem', id, text });

/** Fills the prompt box with our doubt, sends it and returns a function that passes the answer on. Never sends text the user typed. */
async function deliver(doubt: Doubt): Promise<(() => Promise<void>) | undefined> {
  const started = Date.now();
  let tries = 0;
  let ours = ''; // what the box showed after we filled it, as the editor may tidy the text
  let detail = '';
  let warned = false;
  let escapes = 0;
  let blocked = false;
  const warn = async (text: string) => { if (!warned) { warned = true; await problem(doubt.id, text); } };

  while (Date.now() - started < 10 * 60_000) { // long enough to log in, or to finish a long answer
    await sleep(100);
    const waited = Date.now() - started;
    const box = findPromptBox();
    if (!box || !isReady(box, waited)) {
      if (waited > 20_000) await warn(`${site.name} needs your attention, for example to log in.`);
      continue;
    }
    // Before someone's first temporary chat, the site explains what that is. Close it, as it covers the box.
    if (!worked && escapes < 3 && hasNotice()) {
      escapes++;
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
      await sleep(700);
      continue;
    }
    const prompt = !worked ? doubt.first : doubt.follow && answered.has(doubt.follow.after) ? doubt.follow.words : doubt.later;
    const text = squash(readBox(box));
    if (text && (text === ours || text === squash(prompt))) {
      if (isWriting()) continue; // wait for the previous answer
      const before = { question: findQuestion(prompt), answer: JSON.stringify(newestAnswer()) };
      if (await send(text)) {
        if (!worked) void hideThisChat();
        worked = true;
        answered.add(doubt.id);
        return () => passAnswer(doubt.id, prompt, before);
      }
      await problem(doubt.id, `${site.name} did not accept the message.`);
      return undefined;
    }
    if (text) {
      await warn('There is unsent text in the side chat. Clear it and your doubt will be asked.');
    } else if (tries < 4) {
      tries++;
      detail = await insert(prompt, tries);
      const shown = squash(readBox(findPromptBox() ?? box));
      if (shown.length >= squash(prompt).length * 0.9) ours = shown;
      await sleep(250); // the page may still redraw and empty the box
    } else if (hasNotice()) {
      blocked = true;
      await warn(`${site.name} is showing a message first. Click Show ${site.name} and close it. Your doubt will then be asked.`);
    } else if (blocked) {
      blocked = false; // the message was closed, so try again
      tries = 0;
    } else {
      await problem(doubt.id, `Your doubt could not be typed into ${site.name}. (${detail})`);
      return undefined;
    }
  }
  return undefined;
}

/** If the site made an ordinary chat after all, for example in accounts without temporary chats, at least hide it in the list here. */
async function hideThisChat(): Promise<void> {
  for (let waited = 0; waited < 60_000; waited += 100) {
    const id = chatIdOf(location.pathname);
    if (id && !site.isTemporary(location.search)) { await request('hideChat', { id }).catch(console.error); return; }
    await sleep(100);
  }
}

/** The rich editor appears only once the page works. An old chat must also have loaded its messages. */
let worked = false; // a doubt was already sent from this page, which always starts with an empty chat
const answered = new Set<string>(); // the questions this side chat knows
function isReady(box: HTMLElement, waited: number): boolean {
  if (worked) return true;
  if (document.readyState === 'complete' && waited > 5000) return true;
  return box.isContentEditable && (!location.pathname.includes(site.chatPath) || userMessages().length > 0);
}

/** Sends the answer to the bubble while it is being written, and any late changes until the next doubt. */
type Before = { question: HTMLElement | null; answer: string };
async function passAnswer(id: string, prompt: string, before: Before): Promise<void> {
  const started = Date.now();
  let last = '';
  let changed = Date.now();
  let done = false;
  let warned = false;
  let asked = false; // our question was seen on the page
  while (Date.now() - started < 10 * 60_000) {
    await sleep(120);
    const quiet = Date.now() - changed;
    if (done && (again || quiet > 60_000)) return;
    const question = findQuestion(prompt);
    const found = question !== null && question !== before.question;
    asked ||= found;
    let nodes = found ? answerAfter(question) : [];
    if (!found && (asked || before.answer === '[]')) {
      // The question is gone from the page, or a long answer pushed it away before we saw it. Go on only if this is clearly the answer to it.
      const newest = newestAnswer();
      const start = last && squash(plainText(JSON.parse(last))).slice(0, 40);
      if (last ? squash(plainText(newest)).startsWith(start) : JSON.stringify(newest) !== before.answer) nodes = newest;
    }
    const seen = JSON.stringify(nodes);
    if (!plainText(nodes).trim()) {
      // An answer that was already shown stays, even if the page redraws and we lose sight of it.
      if (last && !done && quiet > 5000 && !isWriting()) {
        done = true;
        await request('progress', { kind: 'answer', id, nodes: JSON.parse(last), done });
      }
      if (!last && !warned && Date.now() - started > (isWriting() ? 120_000 : 25_000)) {
        warned = true;
        const where = !question ? 'question not found' : question === before.question ? 'old question' : 'question found';
        await problem(id, `The answer could not be read. (${where}, ${describePage()})`);
      }
    } else if (seen !== last) {
      last = seen;
      changed = Date.now();
      done = false;
      await request('progress', { kind: 'answer', id, nodes, done });
    } else if (!done && quiet > 1200 && !isWriting()) {
      done = true;
      await request('progress', { kind: 'answer', id, nodes, done });
    }
  }
}

/** Clicks send once. If the button is missing or does nothing, presses Enter once. */
async function send(text: string): Promise<boolean> {
  const waiting = () => {
    const box = findPromptBox();
    return box && squash(readBox(box)) === text ? box : null;
  };
  const leftWithin = async (ms: number) => {
    for (let t = 0; t < ms; t += 100) { await sleep(100); if (!waiting()) return true; }
    return false;
  };
  let button: HTMLElement | null = null;
  for (let i = 0; i < 20 && !button; i++) { button = findSendButton(); if (!button) await sleep(100); }
  if (button && waiting()) {
    button.click();
    if (await leftWithin(5000)) return true;
  }
  const box = waiting();
  if (!box) return true;
  box.focus({ preventScroll: true });
  box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
  return leftWithin(3000);
}
