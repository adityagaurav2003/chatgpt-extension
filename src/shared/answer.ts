// An answer travels from the hidden side chat to the bubble as plain data, never as HTML,
// so nothing in it can run on the page. It is kept only in this browser.
export type AnswerNode = string | { tag: string; href?: string; children: AnswerNode[] };

const TEXT_TAGS = new Set(['p', 'br', 'hr', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'del', 'sup', 'sub', 'code', 'pre',
  'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a']);
const MATH_TAGS = new Set(['math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'ms', 'mtext', 'mspace', 'msup', 'msub', 'msubsup', 'mfrac',
  'msqrt', 'mroot', 'mover', 'munder', 'munderover', 'mtable', 'mtr', 'mtd', 'mstyle', 'mpadded', 'mphantom', 'menclose']);
export const SKIP = 'button, [role="button"], svg, style, script, noscript, annotation, input, textarea, img, video, audio, iframe, .sr-only, [aria-hidden="true"]';
const MATH_NS = 'http://www.w3.org/1998/Math/MathML';

/** `codeOf` returns the full code of an element that is a code block, if the page says what it is. `skip` is what else to leave out. */
export function readNodes(parent: Element, codeOf: (el: Element) => string | null = () => null, skip = SKIP): AnswerNode[] {
  const out: AnswerNode[] = [];
  for (const node of parent.childNodes) {
    if (node instanceof Text) { if (node.data) out.push(node.data); continue; }
    if (!(node instanceof Element) || node.matches(skip)) continue;
    const tag = node.localName;
    const whole = codeOf(node);
    if (whole !== null) {
      out.push({ tag: 'pre', children: [whole.replace(/\n$/, '')] });
    } else if (tag === 'pre') {
      // Only the code itself, without the bar that holds its language and buttons.
      const code = node.querySelector<HTMLElement>('code') ?? (node as HTMLElement);
      out.push({ tag, children: [(code.innerText ?? code.textContent ?? '').replace(/\n$/, '')] });
    } else if (TEXT_TAGS.has(tag) || MATH_TAGS.has(tag)) {
      const href = tag === 'a' && /^https?:/.test((node as HTMLAnchorElement).href) ? (node as HTMLAnchorElement).href : undefined;
      out.push({ tag, ...(href ? { href } : {}), children: readNodes(node, codeOf, skip) });
    } else out.push(...readNodes(node, codeOf, skip));
  }
  return out;
}

export const plainText = (nodes: AnswerNode[]): string =>
  nodes.map((n) => (typeof n === 'string' ? n : plainText(n.children))).join('');

export function drawNodes(nodes: AnswerNode[]): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const node of nodes) {
    if (typeof node === 'string') { fragment.append(node); continue; }
    const isMath = MATH_TAGS.has(node.tag);
    if (!isMath && !TEXT_TAGS.has(node.tag)) continue;
    const el = isMath ? document.createElementNS(MATH_NS, node.tag) : document.createElement(node.tag);
    if (el instanceof HTMLAnchorElement && node.href && /^https?:/.test(node.href)) {
      el.href = node.href;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
    }
    el.append(drawNodes(node.children));
    fragment.append(el);
  }
  return fragment;
}
