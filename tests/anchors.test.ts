import { describe, expect, it } from 'vitest';
import { findAnchor, isAt, makeAnchor } from '../src/content/main/anchors';

const show = (html: string) => { document.body.innerHTML = html; return [...document.querySelectorAll('div')]; };
const pick = (a: Node, from: number, z: Node, to: number) => { const r = new Range(); r.setStart(a, from); r.setEnd(z, to); return r; };

describe('anchors', () => {
  it('finds a highlight that crosses elements after a redraw with other spacing', () => {
    const [answer] = show('<div><p>one two <b>three</b> four</p></div>');
    const p = answer!.querySelector('p')!;
    const anchor = makeAnchor(pick(p.firstChild!, 4, p.lastChild!, 3), answer!);
    expect(anchor).toEqual({ quote: 'twothreefo', before: 'one', after: 'ur' });
    const found = findAnchor(anchor, show('<div>\n <p>one  two\n<b> three</b>  four</p></div>'))!;
    expect(found.toString().replace(/\s+/g, ' ')).toBe('two three fo');
    expect(isAt(found, anchor)).toBe(true);
    show('<div>gone</div>');
    expect(isAt(found, anchor)).toBe(false);
  });
  it('chooses the right one when the words repeat', () => {
    const html = '<div>the cat sat. the dog ran.</div><div>then the cat ran off. the end</div>';
    const answers = show(html);
    const anchor = makeAnchor(pick(answers[1]!.firstChild!, 5, answers[1]!.firstChild!, 8), answers[1]!);
    const found = findAnchor(anchor, show(html))!;
    expect(found.startContainer.parentElement).toBe(document.querySelectorAll('div')[1]);
    expect(found.startOffset).toBe(5);
  });
  it('shows no mark when only the same word is found somewhere else', () => {
    const answers = show('<div>water absorbs the red light quickly</div>');
    const anchor = makeAnchor(pick(answers[0]!.firstChild!, 14, answers[0]!.firstChild!, 17), answers[0]!);
    expect(findAnchor(anchor, show('<div>a story about the king</div>'))).toBeNull();
  });
});
