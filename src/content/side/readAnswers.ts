import { plainText } from '../../shared/answer';
import { request } from '../../shared/messages';
import type { Question } from '../../shared/types';
import { findAnswers, isWriting } from '../page';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Finds earlier answers in this chat and passes them to the bubble. */
export async function readAnswers(questions: Question[], wanted: string[]): Promise<void> {
  const started = Date.now();
  let last = '';
  for (;;) {
    const found = findAnswers(questions);
    const answers = wanted.map((id) => ({ id, nodes: found.get(id) ?? [] }));
    const seen = JSON.stringify(answers);
    const complete = answers.every(({ nodes }) => plainText(nodes).trim()) && seen === last && !isWriting();
    if (complete || Date.now() - started > 20_000) {
      await Promise.all(answers.map(({ id, nodes }) => request('progress', plainText(nodes).trim()
        ? { kind: 'answer', id, nodes, done: true }
        : { kind: 'problem', id, text: 'This answer could not be found in ChatGPT any more.' })));
      return;
    }
    last = seen;
    await sleep(250);
  }
}
