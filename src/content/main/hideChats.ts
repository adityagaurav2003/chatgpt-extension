import { request } from '../../shared/messages';
import { report } from '../../shared/tools';
import { chatRows } from '../page';

/** Hides the side chats in the site's list of chats. They stay in the account, because the answers are read from there. */
export function hideSideChats(): void {
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets.push(sheet);
  const hide = (ids: string[]) =>
    sheet.replaceSync(ids.flatMap(chatRows).map((row) => `${row} { display: none !important; }`).join('\n'));
  request('getHidden', {}).then(hide).catch(report);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.hidden) hide((changes.hidden.newValue as string[] | undefined) ?? []);
  });
}
