import type { AnswerNode } from './answer';

export type Message = { role: 'user' | 'assistant'; text: string };

/**
 * The side page picks one prompt: `first` in an empty chat, `later` in a chat that has messages.
 * A follow-up is sent as just its `words` if the question `after` which it comes was asked in the same side chat.
 */
export type Doubt = { id: string; first: string; later: string; follow?: { after: string; words: string } };

/** One question about a mark, with its answer, because the temporary side chat is not kept by the site. */
export type Question = {
  id: string;
  text: string;
  at: number;
  /** Start of the highlighted text without spaces. Missing for follow-ups. */
  quote?: string;
  /** Missing until the answer is complete, and for questions from before version 1.2. */
  answer?: AnswerNode[];
};

/** A highlight the user asked about, and how to find it again (see anchors.ts). */
export type Mark = { id: string; quote: string; before: string; after: string; questions: Question[] };

/** What the user sees about a chat in the list of saved answers. Empty title: not known yet. */
export type ChatInfo = { title: string; url: string };
export type SavedChat = { id: string; info: ChatInfo | null; firstQuestion: string; questions: number; lastAsked: number };

export type Selectors = {
  version: number;
  promptBox: string[];
  sendButton: string[];
  stopButton: string[];
  turn: string[];
  /** A chat in the list on the left. `{id}` stands for the ID of the chat. */
  chatRow: string[];
  chatRowId: string[];
  /** The whole row, when its ID is on a part of it. */
  chatRowWhole: string[];
  deleteConfirm: string[];
  notice: string[];
  codeBlock: string[];
  assistantMessage: string[];
  userMessage: string[];
  /** The written text inside an answer. Empty if the whole answer is text. */
  answerText: string[];
  /** Parts of the page that are never answer text or a prompt box, such as a "Thinking" label. */
  notText: string[];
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
  forgetChat: { args: { mainChatId: string }; result: null };
  getMarks: { args: { mainChatId: string }; result: Mark[] };
  saveMark: { args: { mainChatId: string; mark: Mark; info: ChatInfo }; result: null };
  noteChat: { args: { mainChatId: string; info: ChatInfo }; result: null };
  getHidden: { args: object; result: string[] };
  dropMark: { args: { mainChatId: string; id: string }; result: null };
  read: { args: { questions: Question[]; wanted: string[] }; result: null };
  // from the list of saved answers (forgetChat too)
  listChats: { args: object; result: SavedChat[] };
  // from the side page
  sideReady: { args: { old: boolean }; result: null };
  nextDoubt: { args: object; result: Doubt | null };
  doubtDone: { args: object; result: null };
  hideChat: { args: { id: string }; result: null };
  progress: { args: Progress; result: null };
};

/** Sent by the worker to every frame of the tab. */
export type TabEvent =
  | { event: 'doubt' }
  | { event: 'read'; questions: Question[]; wanted: string[] }
  | { event: 'sideReady'; old: boolean }
  | { event: 'progress'; progress: Progress };
