import { request } from '../../shared/messages';
import { chatIdOf, chatOfRow, chatRows, confirmsDelete, inPopup } from '../page';
import { isOurs } from '../ui';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const isListed = (id: string) => chatRows(id).some((row) => document.querySelector(row) !== null);
const isOpen = (id: string) => chatIdOf(location.pathname) === id;

/** When the user deletes a chat here, its saved marks and answers are deleted too. */
export function forgetDeletedChats(): void {
  let about: string | null = null; // the chat whose menu was opened last
  const notice = (event: Event) => {
    const el = event.target;
    if (!(el instanceof Element) || isOurs(el) || inPopup(el)) return; // menus and dialogs are about the chat before
    about = chatOfRow(el) ?? chatIdOf(location.pathname);
  };
  for (const type of ['pointerdown', 'contextmenu', 'keydown']) window.addEventListener(type, notice, true);
  window.addEventListener('click', (event) => {
    if (about && event.target instanceof Element && confirmsDelete(event.target)) {
      forgetOnceGone(about).catch((error) => console.error('[Side Window]', error));
    }
  }, true);
}

/** Waits for the chat to really go, as deleting can fail and then the site puts the chat back. */
async function forgetOnceGone(id: string): Promise<void> {
  const listed = isListed(id), open = isOpen(id);
  if (!listed && !open) return;
  const isGone = () => !isListed(id) && !isOpen(id);
  for (let gone = 0, waited = 0; waited < 15_000; waited += 250) {
    await sleep(250);
    gone = isGone() ? gone + 1 : 0;
    if (gone < 12) continue; // three seconds
    await request('forgetChat', { mainChatId: id });
    return;
  }
}
