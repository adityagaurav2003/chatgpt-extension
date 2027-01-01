import { listen } from '../shared/messages';
import type { TabEvent } from '../shared/types';
import { addDoubt, clearDoubts, dropDoubt, dropMark, firstDoubt, forgetChat, getHidden, getLink, getMarks, hideChat, saveMark } from './storage';

const tabId = (sender: chrome.runtime.MessageSender): number => {
  if (sender.tab?.id === undefined) throw new Error('Message did not come from a tab');
  return sender.tab.id;
};
const tell = (tab: number, event: TabEvent) => chrome.tabs.sendMessage(tab, event).catch(() => {});

listen({
  async reset(_args, sender) { await clearDoubts(tabId(sender)); return null; },
  async ask(doubt, sender) {
    await addDoubt(tabId(sender), doubt);
    void tell(tabId(sender), { event: 'doubt' });
    return null;
  },
  getLink: ({ mainChatId }) => getLink(mainChatId),
  async forgetChat({ mainChatId }) { await forgetChat(mainChatId); return null; },
  getMarks: ({ mainChatId }) => getMarks(mainChatId),
  async saveMark({ mainChatId, mark }) { await saveMark(mainChatId, mark); return null; },
  async dropMark({ mainChatId, id }) { await dropMark(mainChatId, id); return null; },
  async read({ questions, wanted }, sender) { void tell(tabId(sender), { event: 'read', questions, wanted }); return null; },
  async sideReady({ old }, sender) { void tell(tabId(sender), { event: 'sideReady', old }); return null; },
  async progress(progress, sender) { void tell(tabId(sender), { event: 'progress', progress }); return null; },
  getHidden: () => getHidden(),
  async hideChat({ id }) { await hideChat(id); return null; },
  nextDoubt: (_args, sender) => firstDoubt(tabId(sender)),
  async doubtDone(_args, sender) { await dropDoubt(tabId(sender)); return null; },
});
chrome.tabs.onRemoved.addListener((id) => void clearDoubts(id));
