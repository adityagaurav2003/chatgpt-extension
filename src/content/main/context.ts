import { DOUBT_LABEL } from '../../shared/config';
import type { Message } from '../../shared/types';
import { site } from '../site';

export type PromptInput = {
  messages: Message[];
  /** Which message holds the highlight. */
  index: number;
  highlight: string;
  doubt: string;
  /** Where the highlight starts in its message, from 0 to 1. Used when the quote repeats or is not found. */
  position: number;
  /** What was already asked about this highlight, oldest first. */
  earlier?: { question: string; answer: string }[];
};
export type Limits = { max: number; reach: number };

const GAP = '[...]';
const SMALLEST_PIECE = 200;
/** The part of the prompt that earlier questions may take. */
const EARLIER_SHARE = 0.4;
const squash = (s: string) => s.replace(/\s+/g, '');

function fill(chat: string, highlight: string, doubt: string, before: string): string {
  return [
    `${DOUBT_LABEL} ${doubt}`,
    `It is about this part of a ${site.name} answer I am reading:\n"${highlight}"`,
    ...(before ? [`What I already asked you about this part, and your answers:\n\n${before}`] : []),
    ...(chat ? [`The chat, for background:\n\n${chat}`] : []),
    'Answer only my doubt from the first line, about the part I highlighted. Keep it short and simple.',
  ].join('\n\n');
}

export function buildPrompt({ messages, index, highlight, doubt, position, earlier = [] }: PromptInput, { max, reach }: Limits): string {
  const question = doubt.trim() || 'Explain this simply.';
  const before = tell(earlier, max * EARLIER_SHARE);
  const texts = new Map<number, string>(); // the messages that made it in
  const render = () => {
    const parts: string[] = [];
    messages.forEach(({ role }, i) => {
      const text = texts.get(i);
      if (text !== undefined) {
        const who = role === 'user' ? 'Me' : i === index ? `${site.name} (the answer I am reading)` : site.name;
        parts.push(`${who}: ${text}`);
      } else if (parts.at(-1) !== GAP) parts.push(GAP);
    });
    return fill(texts.size ? parts.join('\n\n') : '', highlight, question, before);
  };
  /** Adds a message, shortened if needed. Returns false when there is no more room. */
  const add = (i: number, shorten: (text: string, room: number) => string): boolean => {
    const text = messages[i]?.text ?? '';
    texts.set(i, text);
    if (render().length <= max) return true;
    texts.set(i, '');
    const room = max - render().length;
    const short = room >= SMALLEST_PIECE ? shorten(text, room) : '';
    if (short) texts.set(i, short);
    else texts.delete(i);
    return false;
  };

  // The highlighted answer matters most, then the messages nearest to it, earlier ones first.
  if (!add(index, (text, room) => trimAnswer(text, highlight, position, room))) return render();
  for (let step = 1; step <= Math.min(reach, messages.length); step++) {
    for (const i of [index - step, index + step]) {
      if (i < 0 || i >= messages.length) continue;
      if (!add(i, (text, room) => `${text.slice(0, room - GAP.length - 1)} ${GAP}`)) return render();
    }
  }
  return render();
}

/** The newest questions and answers that fit in `room`. */
function tell(earlier: { question: string; answer: string }[], room: number): string {
  let text = '';
  for (const { question, answer } of [...earlier].reverse()) {
    const next = `Me: ${question}\n\n${site.name}: ${answer}${text && '\n\n'}${text}`;
    if (next.length > room) return text || `${next.slice(0, room - GAP.length - 1)} ${GAP}`;
    text = next;
  }
  return text;
}

/** Drops the paragraphs farthest from the highlight until the rest fits in `room`. */
function trimAnswer(answer: string, highlight: string, position: number, room: number): string {
  const paragraphs = answer.split(/\n+/).filter((p) => p.trim());

  // Compare without spaces, because the page and the selection space things differently.
  const flat = squash(answer), quote = squash(highlight);
  const guess = position * flat.length;
  let start = -1;
  for (let at = quote ? flat.indexOf(quote) : -1; at !== -1; at = flat.indexOf(quote, at + 1)) {
    if (start === -1 || Math.abs(at - guess) < Math.abs(start - guess)) start = at;
  }
  const end = start === -1 ? guess : start + quote.length;
  if (start === -1) start = guess;

  let offset = 0;
  const ranked = paragraphs.map((text, index) => {
    const from = offset, to = (offset += squash(text).length);
    return { index, distance: Math.max(0, from - end, start - to) };
  }).sort((a, b) => a.distance - b.distance);

  // Add the nearest paragraphs first and stop at the first one that does not fit.
  const kept = new Set<number>();
  let best = '';
  for (const { index } of ranked) {
    kept.add(index);
    const text = join(paragraphs, kept);
    if (text.length > room) break;
    best = text;
  }
  return best;
}

function join(paragraphs: string[], kept: Set<number>): string {
  const parts: string[] = [];
  paragraphs.forEach((text, i) => {
    if (kept.has(i)) parts.push(text);
    else if (parts.at(-1) !== GAP) parts.push(GAP);
  });
  return parts.join('\n\n');
}
