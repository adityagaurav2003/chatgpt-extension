import type { AnswerNode } from './answer';

export type Message = { role: 'user' | 'assistant'; text: string };

/** The side page picks one prompt: `first` in an empty chat, `later` in a chat that has messages. */
export type Doubt = { id: string; first: string; later: string };

export type Selectors = {
  version: number;
  promptBox: string[];
  sendButton: string[];
  stopButton: string[];
  turn: string[];
  assistantMessage: string[];
  userMessage: string[];
};

/** What the hidden side chat reports back about a doubt. */
export type Progress =
  | { kind: 'answer'; id: string; nodes: AnswerNode[]; done: boolean }
  | { kind: 'problem'; id: string; text: string };

/** Every message a content script can send, with the worker's answer. */
export type Requests = {
  // from the main page
  reset: { args: object; result: null };
  ask: { args: Doubt; result: null };
  getLink: { args: { mainChatId: string }; result: string | null };
  saveLink: { args: { mainChatId: string; sideChatId: string }; result: null };
  // from the side page
  sideReady: { args: object; result: null };
  sideChat: { args: { id: string }; result: null };
  nextDoubt: { args: object; result: Doubt | null };
  doubtDone: { args: object; result: null };
  progress: { args: Progress; result: null };
};

/** Sent by the worker to every frame of the tab. */
export type TabEvent =
  | { event: 'doubt' }
  | { event: 'sideReady' }
  | { event: 'sideChat'; id: string }
  | { event: 'progress'; progress: Progress };
