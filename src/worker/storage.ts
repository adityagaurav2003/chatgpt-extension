import type { Doubt, Mark } from '../shared/types';

// Changes run one at a time, so two of them cannot overwrite each other.
let last: Promise<unknown> = Promise.resolve();
function inOrder<T>(job: () => Promise<T>): Promise<T> {
  const next = last.then(job, job);
  last = next.catch(() => {});
  return next;
}

const queueKey = (tabId: number) => `queue:${tabId}`;
async function readQueue(tabId: number): Promise<Doubt[]> {
  const key = queueKey(tabId);
  return ((await chrome.storage.session.get(key))[key] as Doubt[] | undefined) ?? [];
}
const writeQueue = (tabId: number, queue: Doubt[]) => chrome.storage.session.set({ [queueKey(tabId)]: queue });

export const addDoubt = (tabId: number, doubt: Doubt) =>
  inOrder(async () => writeQueue(tabId, [...(await readQueue(tabId)), doubt]));
export const firstDoubt = (tabId: number) => inOrder(async () => (await readQueue(tabId))[0] ?? null);
export const dropDoubt = (tabId: number) => inOrder(async () => writeQueue(tabId, (await readQueue(tabId)).slice(1)));
export const clearDoubts = (tabId: number) => inOrder(() => chrome.storage.session.remove(queueKey(tabId)));

// The side chats of each main chat from before version 1.2. New side chats are temporary and have no lasting ID.
async function readLinks(): Promise<Record<string, string>> {
  return ((await chrome.storage.local.get('sideChats')).sideChats as Record<string, string> | undefined) ?? {};
}
export const getLink = (mainChatId: string) => inOrder(async () => (await readLinks())[mainChatId] ?? null);

// Ordinary chats the extension started itself. They are hidden in the site's list of chats.
async function readHidden(): Promise<string[]> {
  const hidden = (await chrome.storage.local.get('hidden')).hidden as string[] | undefined;
  return hidden ?? Object.values(await readLinks()); // chats from before this list existed
}
export const getHidden = () => inOrder(readHidden);
export const hideChat = (id: string) => inOrder(async () =>
  chrome.storage.local.set({ hidden: [...new Set([...(await readHidden()), id])] }));

const marksKey = (mainChatId: string) => `marks:${mainChatId}`;
async function readMarks(mainChatId: string): Promise<Mark[]> {
  const key = marksKey(mainChatId);
  return ((await chrome.storage.local.get(key))[key] as Mark[] | undefined) ?? [];
}
export const getMarks = (mainChatId: string) => inOrder(() => readMarks(mainChatId));
export const saveMark = (mainChatId: string, mark: Mark) => inOrder(async () => {
  const others = (await readMarks(mainChatId)).filter((m) => m.id !== mark.id);
  await chrome.storage.local.set({ [marksKey(mainChatId)]: [...others, mark] });
});
export const dropMark = (mainChatId: string, id: string) => inOrder(async () => {
  const others = (await readMarks(mainChatId)).filter((m) => m.id !== id);
  if (others.length) await chrome.storage.local.set({ [marksKey(mainChatId)]: others });
  else await chrome.storage.local.remove(marksKey(mainChatId));
});

/** The main chat was deleted, so everything saved about it goes too. */
export const forgetChat = (mainChatId: string) => inOrder(async () => {
  const hidden = await readHidden();
  const { [mainChatId]: _gone, ...sideChats } = await readLinks();
  await chrome.storage.local.set({ sideChats, hidden }); // `hidden` may have been derived from the links
  await chrome.storage.local.remove(marksKey(mainChatId));
});
