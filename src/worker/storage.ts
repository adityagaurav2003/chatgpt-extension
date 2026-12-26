import type { Doubt } from '../shared/types';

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

async function readLinks(): Promise<Record<string, string>> {
  return ((await chrome.storage.local.get('sideChats')).sideChats as Record<string, string> | undefined) ?? {};
}
export const getLink = (mainChatId: string) => inOrder(async () => (await readLinks())[mainChatId] ?? null);
export const saveLink = (mainChatId: string, sideChatId: string) =>
  inOrder(async () => chrome.storage.local.set({ sideChats: { ...(await readLinks()), [mainChatId]: sideChatId } }));
