// Remembers where a highlight was, in a way that survives reloads and redraws of the page.
export type Anchor = {
  /** All three without spaces, because the page may space things differently next time. */
  quote: string;
  before: string;
  after: string;
};

const AROUND = 40;
const LONG_QUOTE = 60;
const squash = (s: string) => s.replace(/\s+/g, '');

export function makeAnchor(range: Range, answer: Element): Anchor {
  const before = new Range();
  before.setStart(answer, 0);
  before.setEnd(range.startContainer, range.startOffset);
  const after = new Range();
  after.setStart(range.endContainer, range.endOffset);
  after.setEnd(answer, answer.childNodes.length);
  return {
    quote: squash(range.toString()),
    before: squash(before.toString()).slice(-AROUND),
    after: squash(after.toString()).slice(0, AROUND),
  };
}

export const isAt = (range: Range, anchor: Anchor) =>
  range.startContainer.isConnected && !range.collapsed && squash(range.toString()) === anchor.quote;

/** Finds the highlight again. Returns null if it is not on the page, or if only a weak match is. */
export function findAnchor({ quote, before, after }: Anchor, answers: Element[]): Range | null {
  if (!quote) return null;
  let best: { text: PageText; at: number } | null = null;
  let bestScore = -1;
  for (const answer of answers) {
    const text = readText(answer);
    for (let at = text.flat.indexOf(quote); at !== -1; at = text.flat.indexOf(quote, at + 1)) {
      const end = at + quote.length;
      let score = 0;
      while (score < before.length && before.at(-1 - score) === text.flat[at - 1 - score]) score++;
      for (let i = 0; i < after.length && after[i] === text.flat[end + i]; i++) score++;
      if (score > bestScore) { bestScore = score; best = { text, at }; }
    }
  }
  if (!best || (quote.length < LONG_QUOTE && bestScore < (before.length + after.length) / 2)) return null;
  const range = new Range();
  const start = best.text.place(best.at), end = best.text.place(best.at + quote.length - 1);
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset + 1);
  return range;
}

type PageText = { flat: string; place: (index: number) => { node: Text; offset: number } };

/** The text of an element without spaces, and the way back from a character to its place on the page. */
function readText(el: Element): PageText {
  const pieces: { node: Text; start: number }[] = [];
  let flat = '';
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const text = squash(node.data);
    if (!text) continue;
    pieces.push({ node, start: flat.length });
    flat += text;
  }
  const place = (index: number) => {
    const { node, start } = pieces.findLast((piece) => piece.start <= index)!;
    let left = index - start;
    let offset = 0;
    while (/\s/.test(node.data[offset]!) || left-- > 0) offset++;
    return { node, offset };
  };
  return { flat, place };
}
