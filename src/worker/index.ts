import { listen } from '../shared/messages';
import type { TabEvent } from '../shared/types';
import { addDoubt, clearDoubts, dropDoubt, dropMark, firstDoubt, getHidden, getLink, getMarks, hideChat, saveLink, saveMark } from './storage';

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
  async saveLink({ mainChatId, sideChatId }) { await saveLink(mainChatId, sideChatId); return null; },
  getMarks: ({ mainChatId }) => getMarks(mainChatId),
  async saveMark({ mainChatId, mark }) { await saveMark(mainChatId, mark); return null; },
  async dropMark({ mainChatId, id }) { await dropMark(mainChatId, id); return null; },
  async read({ questions, wanted }, sender) { void tell(tabId(sender), { event: 'read', questions, wanted }); return null; },
  async sideReady(_args, sender) { void tell(tabId(sender), { event: 'sideReady' }); return null; },
  async sideChat({ id }, sender) { void tell(tabId(sender), { event: 'sideChat', id }); return null; },
  async progress(progress, sender) { void tell(tabId(sender), { event: 'progress', progress }); return null; },
  getHidden: () => getHidden(),
  async hideChat({ id }) { await hideChat(id); return null; },
  nextDoubt: (_args, sender) => firstDoubt(tabId(sender)),
  async doubtDone(_args, sender) { await dropDoubt(tabId(sender)); return null; },
});
chrome.tabs.onRemoved.addListener((id) => void clearDoubts(id));
