// The hidden side chat: the real ChatGPT site in an invisible frame on this page.
// It is shown only when ChatGPT needs the user, for example to log in.
import { FRAME_NAME } from '../../shared/config';
import { onTabEvent, request } from '../../shared/messages';
import type { Doubt, Progress } from '../../shared/types';
import { chatIdOf } from '../page';
import { ICONS, mount } from '../ui';
import { closeAnswer } from './answerBubble';

let mainChatId: string | null = null;
let sideChatId: string | null = null;
let layer: HTMLElement | null = null;
let ready = false;
let setup: Promise<unknown> = Promise.resolve();
const listeners = new Map<string, (progress: Progress) => void>();

export function startSideChat(): void {
  onTabEvent((message) => {
    if (message.event === 'sideReady') ready = true;
    if (message.event === 'progress') listeners.get(message.progress.id)?.(message.progress);
    if (message.event === 'sideChat' && layer && message.id !== mainChatId) {
      sideChatId = message.id;
      saveLink();
    }
  });
  enterChat(chatIdOf(location.pathname));
  // ChatGPT changes chats without reloading the page.
  let path = location.pathname;
  setInterval(() => {
    if (location.pathname === path) return;
    path = location.pathname;
    const id = chatIdOf(path);
    if (id === mainChatId) return;
    if (!mainChatId && id && layer) { mainChatId = id; saveLink(); } // a new chat just got its ID
    else enterChat(id);
  }, 500);
}

const saveLink = () => {
  if (mainChatId && sideChatId) void request('saveLink', { mainChatId, sideChatId }).catch(console.error);
};

function enterChat(id: string | null): void {
  closeAnswer();
  listeners.clear();
  layer?.remove();
  layer = null;
  mainChatId = id;
  sideChatId = null;
  setup = (async () => {
    await request('reset', {}); // drop doubts that were waiting for the old side chat
    const link = id ? await request('getLink', { mainChatId: id }) : null;
    if (mainChatId === id) sideChatId ??= link;
  })().catch((error) => console.error('[Side Window]', error));
}

/** Loads the hidden side chat. Called when the user starts typing, so it is ready sooner. */
export async function prepare(): Promise<void> {
  const chat = mainChatId;
  await setup;
  if (layer || chat !== mainChatId) return;
  ready = false;
  const el = mount('frame');
  layer = el;
  el.innerHTML = `<div class="bar"><span class="title">ChatGPT</span><button type="button" aria-label="Hide ChatGPT">${ICONS.close}</button></div>`;
  el.querySelector('button')!.addEventListener('click', () => showFrame(false));
  const frame = document.createElement('iframe');
  frame.name = FRAME_NAME;
  frame.title = 'ChatGPT side chat';
  frame.src = new URL(sideChatId ? `/c/${sideChatId}` : '/', location.origin).href;
  el.append(frame);
  showFrame(false);
}

/** While hidden the frame is inert, so ChatGPT cannot take the focus from the user's typing. */
export function showFrame(show: boolean): void {
  layer?.classList.toggle('shown', show);
  const frame = layer?.querySelector('iframe');
  if (frame) frame.inert = !show;
  layer?.toggleAttribute('inert', !show);
}

export async function ask(doubt: Doubt, onProgress: (progress: Progress) => void): Promise<void> {
  listeners.set(doubt.id, onProgress);
  await prepare();
  await request('ask', doubt);
  setTimeout(() => {
    if (!ready && listeners.has(doubt.id)) onProgress({ kind: 'problem', id: doubt.id, text: 'ChatGPT is not loading. Check your connection.' });
  }, 25_000);
}
