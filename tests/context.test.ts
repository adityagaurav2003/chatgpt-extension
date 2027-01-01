import { describe, expect, it } from 'vitest';
import { FIRST_LIMITS, LATER_LIMITS } from '../src/shared/config';
import type { Message } from '../src/shared/types';
import { buildPrompt } from '../src/content/main/context';

const paras = Array.from({ length: 20 }, (_, i) => `Paragraph ${i} ${'x'.repeat(80)}`);
const answer = paras.join('\n\n');
const only = (text: string): Message[] => [{ role: 'assistant', text }];
const base = { messages: only(answer), index: 0, highlight: 'Paragraph 10', doubt: 'why?', position: 0.5 };
const all = (max: number) => ({ max, reach: Infinity });

const chat: Message[] = Array.from({ length: 11 }, (_, i) =>
  ({ role: i % 2 ? 'assistant' : 'user', text: `Message-${i}- ${'y'.repeat(300)}` }));
const inChat = { ...base, messages: chat, index: 5, highlight: 'Message-5-' };
const present = (p: string) => chat.flatMap((_, i) => (p.includes(`Message-${i}- `) ? [i] : []));

describe('the highlighted answer', () => {
  it('is whole when it fits', () => {
    const p = buildPrompt(base, all(12000));
    expect(p).toContain(answer);
    expect(p).toContain('"Paragraph 10"');
    expect(p).toContain('My doubt: why?');
    expect(p).toMatch(/Keep it short and simple\.$/);
  });
  it('uses a default for an empty doubt', () => {
    expect(buildPrompt({ ...base, doubt: '  \n' }, all(12000))).toContain('My doubt: Explain this simply.');
  });
  it('loses the paragraphs farthest from the highlight first', () => {
    const p = buildPrompt(base, all(1000));
    expect(p.length).toBeLessThanOrEqual(1000);
    for (const kept of [9, 10, 11]) expect(p).toContain(paras[kept]);
    for (const cut of [0, 19]) expect(p).not.toContain(paras[cut]);
    expect(p).toContain('[...]');
  });
  it('uses the position to choose between repeated quotes', () => {
    const messages = only(['same', ...paras, 'same'].join('\n'));
    const p = buildPrompt({ ...base, messages, highlight: 'same', position: 1 }, all(700));
    expect(p).toContain(paras[19]);
    expect(p).not.toContain(paras[0]);
  });
  it('finds a highlight that spans paragraphs', () => {
    const p = buildPrompt({ ...base, highlight: `${paras[3]}\n${paras[4]}`, position: 0.9 }, all(1000));
    expect(p).toContain(`${paras[3]}\n\n${paras[4]}`);
  });
  it('never costs the highlight or the doubt', () => {
    const highlight = 'h'.repeat(500), doubt = 'd'.repeat(500);
    const p = buildPrompt({ ...base, highlight, doubt }, all(300));
    expect(p).toContain(highlight);
    expect(p).toContain(doubt);
    expect(p).not.toContain('Paragraph');
  });
});

describe('the rest of the chat', () => {
  it('is all there, in order, for the first doubt', () => {
    const p = buildPrompt(inChat, FIRST_LIMITS);
    expect(present(p)).toEqual(chat.map((_, i) => i));
    expect(p.indexOf('Message-0-')).toBeLessThan(p.indexOf('Message-10-'));
    expect(p).toContain('Me: Message-4-');
    expect(p).toContain('ChatGPT (the answer I am reading): Message-5-');
    expect(p).not.toContain('[...]');
  });
  it('is only the nearby messages for later doubts', () => {
    expect(present(buildPrompt(inChat, LATER_LIMITS))).toEqual([3, 4, 5, 6, 7]);
  });
  it('loses the farthest messages first when too long', () => {
    for (const max of [900, 1300, 1700, 2100, 2500]) {
      const p = buildPrompt(inChat, all(max));
      expect(p.length).toBeLessThanOrEqual(max);
      const kept = present(p);
      expect(kept).toContain(5);
      expect(kept).toEqual(Array.from({ length: kept.length }, (_, i) => kept[0]! + i));
    }
    expect(present(buildPrompt(inChat, all(1700)))).toContain(4);
  });
});

describe('earlier questions about the same part', () => {
  const earlier = [{ question: 'what is x?', answer: 'X is a number.' }, { question: 'and y?', answer: 'Y is too.' }];
  it('are sent in order, before the chat', () => {
    const p = buildPrompt({ ...base, earlier }, all(12000));
    const places = ['what is x?', 'X is a number.', 'and y?', 'Y is too.', 'The chat, for background'].map((s) => p.indexOf(s));
    expect(places.every((at, i) => at > (places[i - 1] ?? 0))).toBe(true);
    expect(p.startsWith('My doubt: why?')).toBe(true);
  });
  it('are shortened from the oldest when they are long, and never break the limit', () => {
    const long = Array.from({ length: 9 }, (_, i) => ({ question: `q${i}-`, answer: `a${i}- ${'z'.repeat(1500)}` }));
    const p = buildPrompt({ ...base, earlier: long }, all(8000));
    expect(p.length).toBeLessThanOrEqual(8000);
    expect(p).toContain('q8-');
    expect(p).not.toContain('q0-');
    expect(p).toContain('Paragraph 10 ');
  });
  it('are left out when there are none', () => {
    expect(buildPrompt({ ...base, earlier: [] }, all(12000))).toBe(buildPrompt(base, all(12000)));
  });
});
