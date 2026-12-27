import type { AnswerNode } from './answer';

export type Message = { role: 'user' | 'assistant'; text: string };

/** The side page picks one prompt: `first` in an empty chat, `later` in a chat that has messages. */
export type Doubt = { id: string; first: string; later: string };

/** One question about a mark. The answer is not stored: it is read from the side chat when needed. */
export type Question = {
  id: string;
  text: string;
  at: number;
  /** Start of the highlighted text without spaces. Missing for follow-ups. */
  quote?: string;
};

/** A highlight the user asked about, and how to find it again (see anchors.ts). */
export type Mark = { id: string; quote: string; before: string; after: string; questions: Question[] };

export type Selectors = {
  version: number;
  promptBox: string[];
  sendButton: string[];
  stopButton: string[];
  turn: string[];
  /** A chat in the list on the left. `{id}` stands for the ID of the chat. */
  chatRow: string[];
  codeBlock: string[];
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
  getMarks: { args: { mainChatId: string }; result: Mark[] };
  saveMark: { args: { mainChatId: string; mark: Mark }; result: null };
  getHidden: { args: object; result: string[] };
  dropMark: { args: { mainChatId: string; id: string }; result: null };
  read: { args: { questions: Question[]; wanted: string[] }; result: null };
  // from the side page
  sideReady: { args: object; result: null };
  sideChat: { args: { id: string }; result: null };
  nextDoubt: { args: object; result: Doubt | null };
  doubtDone: { args: object; result: null };
  hideChat: { args: { id: string }; result: null };
  progress: { args: Progress; result: null };
};

/** Sent by the worker to every frame of the tab. */
export type TabEvent =
  | { event: 'doubt' }
  | { event: 'read'; questions: Question[]; wanted: string[] }
  | { event: 'sideReady' }
  | { event: 'sideChat'; id: string }
  | { event: 'progress'; progress: Progress };
