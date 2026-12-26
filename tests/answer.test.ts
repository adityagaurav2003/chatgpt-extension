import { describe, expect, it } from 'vitest';
import { type AnswerNode, drawNodes, readNodes } from '../src/shared/answer';

const roundTrip = (html: string) => {
  const from = document.createElement('div'), to = document.createElement('div');
  from.innerHTML = html;
  to.append(drawNodes(readNodes(from)));
  return to.innerHTML;
};

describe('answers', () => {
  it('keeps text formatting and drops wrappers and attributes', () => {
    expect(roundTrip('<div class="x"><p onclick="a()">Hi <strong style="color:red">you</strong></p><ul><li>one</li></ul></div>'))
      .toBe('<p>Hi <strong>you</strong></p><ul><li>one</li></ul>');
  });
  it('keeps only the code of a code block', () => {
    expect(roundTrip('<pre><div>python<button>Copy</button></div><code><span>a = 1\nb = 2\n</span></code></pre>')).toBe('<pre>a = 1\nb = 2</pre>');
  });
  it('shows a formula once', () => {
    expect(roundTrip('<span><math><semantics><mrow><mi>x</mi></mrow><annotation>x</annotation></semantics></math><span aria-hidden="true">x</span></span>'))
      .toBe('<math><semantics><mrow><mi>x</mi></mrow></semantics></math>');
  });
  it('drops scripts, images and unsafe links', () => {
    expect(roundTrip('<script>x</script><img src=x onerror=y><a href="javascript:x">bad</a> <a href="https://a.com/">ok</a>'))
      .toBe('<a>bad</a> <a href="https://a.com/" target="_blank" rel="noopener noreferrer">ok</a>');
    const forged: AnswerNode[] = [{ tag: 'script', children: ['x'] }, { tag: 'a', href: 'javascript:x', children: ['y'] }];
    const div = document.createElement('div');
    div.append(drawNodes(forged));
    expect(div.innerHTML).toBe('<a>y</a>');
  });
});
