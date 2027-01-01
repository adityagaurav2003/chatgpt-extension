// The hidden side chat: the real site in an invisible frame on this page.
// It is a temporary chat, so the site does not save it or list it on any device.
// It is shown only when the site needs the user, for example to log in.
import { FRAME_NAME, OLD_FRAME_NAME } from '../../shared/config';
import { onTabEvent, request } from '../../shared/messages';
import type { Doubt, Progress, Question } from '../../shared/types';
import { chatIdOf } from '../page';
import { site } from '../site';
import { ICONS, mount } from '../ui';
import { forgetUnfinished } from './answerBubble';
import { nameChat, showMarks } from './marks';

let mainChatId: string | null = null;
let layer: HTMLElement | null = null;
let ready = false;
/** A side chat from before version 1.2, loaded only to read its answers. */
let oldLayer: HTMLElement | null = null;
let oldReady = false;
let setup: Promise<unknown> = Promise.resolve();
const listeners = new Map<string, (progress: Progress) => void>();

export function startSideChat(): void {
  onTabEvent((message) => {
    if (message.event === 'sideReady') { if (message.old) oldReady = true; else ready = true; }
    if (message.event === 'progress' && message.progress.kind === 'answer') showFrame(false); // no longer needed
    if (message.event === 'progress') listeners.get(message.progress.id)?.(message.progress);
  });
  enterChat(chatIdOf(location.pathname));
  // The site changes chats without reloading the page.
  let path = location.pathname;
  setInterval(() => {
    if (location.pathname === path) return;
    path = location.pathname;
    const id = chatIdOf(path);
    if (id === mainChatId) return;
    if (!mainChatId && id && layer) { mainChatId = id; nameChat(id); } // a new chat just got its ID
    else enterChat(id);
  }, 500);
}

function enterChat(id: string | null): void {
  forgetUnfinished();
  listeners.clear();
  layer?.remove();
  layer = null;
  closeOld();
  mainChatId = id;
  showMarks(id);
  // Drop doubts that were waiting for the side chat of the other chat.
  setup = request('reset', {}).catch((error) => console.error('[Side Window]', error));
}

/** Loads the hidden side chat. Called when text is highlighted, so it is ready sooner. */
export async function prepare(): Promise<void> {
  const chat = mainChatId;
  await setup;
  if (layer || chat !== mainChatId) return;
  ready = false;
  const el = mount('frame');
  layer = el;
  el.innerHTML = `<div class="bar"><span class="title">${site.name}</span><button type="button" aria-label="Hide ${site.name}">${ICONS.close}</button></div>`;
  el.querySelector('button')!.addEventListener('click', () => showFrame(false));
  addFrame(el, FRAME_NAME, site.temporary);
  showFrame(false);
}

function addFrame(el: HTMLElement, name: string, path: string): void {
  const frame = document.createElement('iframe');
  frame.name = name;
  frame.title = `${site.name} side chat`;
  frame.inert = true;
  frame.src = new URL(path, location.origin).href;
  el.append(frame);
}

function closeOld(): void {
  oldLayer?.remove();
  oldLayer = null;
  oldReady = false;
}

/** While hidden the frame is inert, so the site cannot take the focus from the user's typing. */
export function showFrame(show: boolean): void {
  layer?.classList.toggle('shown', show);
  const frame = layer?.querySelector('iframe');
  if (frame) frame.inert = !show;
  layer?.toggleAttribute('inert', !show);
}

export const canShowFrame = () => layer !== null;

export async function ask(doubt: Doubt, onProgress: (progress: Progress) => void): Promise<void> {
  listeners.set(doubt.id, onProgress);
  await prepare();
  await request('ask', doubt);
  setTimeout(() => {
    if (!ready && listeners.has(doubt.id)) onProgress({ kind: 'problem', id: doubt.id, text: `${site.name} is not loading. Check your connection.` });
  }, 25_000);
}

const LOST = 'This answer was not saved, because the page was closed or changed before it was complete. Ask it again below.';

/**
 * Reads answers that are not saved from the side chat that was used before version 1.2, if there is one.
 * `questions` are all questions of this chat, `wanted` the IDs to read.
 */
export async function readAgain(questions: Question[], wanted: string[], onProgress: (progress: Progress) => void): Promise<void> {
  const fail = (text: string) => wanted.forEach((id) => onProgress({ kind: 'problem', id, text }));
  const chat = mainChatId;
  try {
    const link = chat ? await request('getLink', { mainChatId: chat }) : null;
    if (chat !== mainChatId) return;
    if (!link) return fail(LOST);
    const waiting = new Set(wanted);
    wanted.forEach((id) => listeners.set(id, (progress) => {
      onProgress(progress);
      waiting.delete(id);
      if (!waiting.size && oldLayer === el) closeOld();
    }));
    closeOld();
    const el = mount('frame');
    oldLayer = el;
    el.toggleAttribute('inert', true);
    addFrame(el, OLD_FRAME_NAME, site.chatPath + link);
    for (let waited = 0; !oldReady; waited += 100) {
      if (oldLayer !== el) return;
      if (waited > 25_000) { closeOld(); return fail(`${site.name} is not loading. Check your connection.`); }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (oldLayer === el) await request('read', { questions, wanted });
  } catch (error) {
    console.error('[Side Window]', error);
    fail('The extension was updated. Reload this page and try again.');
  }
}
