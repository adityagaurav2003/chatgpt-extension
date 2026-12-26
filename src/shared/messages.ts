import type { Requests, TabEvent } from './types';

type Name = keyof Requests;
type Reply = { ok: true; result: unknown } | { ok: false; error: string };
export type Handlers = {
  [K in Name]: (args: Requests[K]['args'], sender: chrome.runtime.MessageSender) => Promise<Requests[K]['result']>;
};

export async function request<K extends Name>(name: K, args: Requests[K]['args']): Promise<Requests[K]['result']> {
  const reply: Reply = await chrome.runtime.sendMessage({ name, args });
  if (!reply.ok) throw new Error(reply.error);
  return reply.result as Requests[K]['result'];
}

export function listen(handlers: Handlers): void {
  chrome.runtime.onMessage.addListener((message, sender, respond: (reply: Reply) => void) => {
    const handler = handlers[message.name as Name] as ((a: unknown, s: chrome.runtime.MessageSender) => Promise<unknown>) | undefined;
    if (!handler) return false;
    handler(message.args, sender).then(
      (result) => respond({ ok: true, result }),
      (error) => respond({ ok: false, error: String(error) }),
    );
    return true; // the reply comes later
  });
}

export function onTabEvent(handler: (event: TabEvent) => void): void {
  chrome.runtime.onMessage.addListener((message) => { if (message?.event) handler(message as TabEvent); });
}
