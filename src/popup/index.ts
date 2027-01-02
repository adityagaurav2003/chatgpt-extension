// The window of the toolbar icon: every chat with saved answers, so that those of a chat deleted on another device can be deleted here.
import { request } from '../shared/messages';
import type { SavedChat } from '../shared/types';

const SITES: Record<string, string> = { 'chatgpt.com': 'ChatGPT', 'claude.ai': 'Claude' };
const list = document.querySelector<HTMLElement>('#chats')!;
const empty = document.querySelector<HTMLElement>('#empty')!;
const footer = document.querySelector<HTMLElement>('footer')!;

const report = (error: unknown) => {
  console.error('[Side Window]', error);
  empty.textContent = 'Something went wrong. Close this and try again.';
  empty.hidden = false;
};

/** The first click only asks, as deleting cannot be undone. */
function onSure(button: HTMLButtonElement, action: () => Promise<unknown>): void {
  const label = button.textContent;
  const calm = () => { button.classList.remove('sure'); button.textContent = label; };
  button.addEventListener('blur', calm);
  button.addEventListener('click', () => {
    if (button.classList.contains('sure')) { calm(); action().then(show).catch(report); return; }
    button.classList.add('sure');
    button.textContent = 'Sure?';
  });
}

function row(chat: SavedChat): HTMLElement {
  const url = chat.info && URL.canParse(chat.info.url) ? new URL(chat.info.url) : null;
  const site = url?.protocol === 'https:' ? SITES[url.hostname] : undefined;
  const open = document.createElement(site ? 'a' : 'div');
  open.className = 'chat';
  if (open instanceof HTMLAnchorElement) { open.href = url!.href; open.target = '_blank'; open.title = 'Open this chat'; }
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = chat.info?.title || chat.firstQuestion || 'Chat';
  const about = document.createElement('span');
  about.className = 'about';
  const date = new Date(chat.lastAsked).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  about.textContent = [site, `${chat.questions} ${chat.questions === 1 ? 'question' : 'questions'}`, date].filter(Boolean).join(' · ');
  open.append(name, about);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Delete';
  remove.setAttribute('aria-description', `Saved answers of: ${name.textContent}`);
  onSure(remove, () => request('forgetChat', { mainChatId: chat.id }));
  const item = document.createElement('li');
  item.append(open, remove);
  return item;
}

let chats: SavedChat[] = [];
async function show(): Promise<void> {
  chats = await request('listChats', {});
  list.replaceChildren(...chats.map(row));
  empty.hidden = chats.length > 0;
  footer.hidden = chats.length === 0;
}

onSure(document.querySelector<HTMLButtonElement>('#all')!, async () => {
  for (const { id } of chats) await request('forgetChat', { mainChatId: id });
});
show().catch(report);
