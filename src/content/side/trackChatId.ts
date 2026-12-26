import { request } from '../../shared/messages';
import { chatIdOf } from '../page';

/** Tells the main page which chat the side frame is showing. */
export function trackChatId(): void {
  let last: string | null = null;
  setInterval(() => {
    const id = chatIdOf(location.pathname);
    if (!id || id === last) return;
    last = id;
    request('sideChat', { id }).catch(() => { last = null; });
  }, 400);
}
