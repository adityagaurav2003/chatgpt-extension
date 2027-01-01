import { type AnswerNode, plainText } from '../../shared/answer';
import { request } from '../../shared/messages';
import type { Question } from '../../shared/types';
import { type Exchange, isWriting, matchAnswers, readExchanges, scrollChat } from '../page';
import { site } from '../site';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PATIENCE = 20_000;

/** Finds earlier answers in this chat and passes them to the bubble. */
export async function readAnswers(questions: Question[], wanted: string[]): Promise<void> {
  const started = Date.now();
  const inTime = () => Date.now() - started < PATIENCE;
  let answers = new Map<string, AnswerNode[]>();
  const complete = () => wanted.every((id) => plainText(answers.get(id) ?? []).trim());

  // Tries again until the time is up, because the chat may still be loading.
  while (!complete() && inTime()) {
    let exchanges = await settled(questions, inTime);
    answers = matchAnswers(questions, exchanges);
    // In a long chat the older messages are loaded only when scrolled to.
    let scrolled = false;
    while (!complete() && inTime() && scrollChat(-1)) {
      scrolled = true;
      await sleep(200);
      const now = readExchanges(questions);
      const known = new Set(exchanges.map((e) => e.key));
      exchanges = [...now.filter((e) => !known.has(e.key)), ...exchanges.map((e) => now.find((n) => n.key === e.key) ?? e)];
      answers = matchAnswers(questions, exchanges);
    }
    if (scrolled) scrollChat(1000);
    if (!complete()) await sleep(300);
  }

  await Promise.all(wanted.map((id) => {
    const nodes = answers.get(id) ?? [];
    return request('progress', plainText(nodes).trim()
      ? { kind: 'answer', id, nodes, done: true }
      : { kind: 'problem', id, text: `This answer could not be found in ${site.name} any more.` });
  }));
}

/** Waits until the chat is on the page and no longer changing. */
async function settled(questions: Question[], inTime: () => boolean): Promise<Exchange[]> {
  let last = '';
  for (;;) {
    const exchanges = readExchanges(questions);
    const seen = JSON.stringify(exchanges);
    if ((exchanges.length && seen === last && !isWriting()) || !inTime()) return exchanges;
    last = seen;
    await sleep(250);
  }
}
