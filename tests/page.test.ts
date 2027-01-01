import { beforeEach, describe, expect, it } from 'vitest';
import { site } from '../src/content/site';
import { plainText } from '../src/shared/answer';
import { answerAfter, chatIdOf, chatOfRow, chatRows, confirmsDelete, findPromptBox, findQuestion, matchAnswers, newestAnswer, readChat, readExchanges, readSelection } from '../src/content/page';

const select = (start: string, end = start) => {
  const a = document.querySelector(start)!.firstChild!, z = document.querySelector(end)!.firstChild!;
  getSelection()!.setBaseAndExtent(a, 0, z, z.textContent!.length);
};

describe('readSelection', () => {
  beforeEach(() => {
    getSelection()?.removeAllRanges();
    document.body.innerHTML = `<nav><p id="nav">old chat</p></nav><main>
      <div data-message-author-role="user"><p id="mine">my question</p></div>
      <div data-message-author-role="assistant"><p id="a1">first part</p><p id="a2">second part</p></div>
      <div id="box" contenteditable="true"><p id="typed">typing</p></div></main>`;
  });
  it('accepts text in an answer', () => {
    select('#a2');
    expect(readSelection()).toMatchObject({ highlight: 'second part' });
    expect(readSelection()!.answer).toContain('first part');
  });
  it.each(['#mine', '#nav', '#typed'])('rejects %s', (id) => {
    select(id);
    expect(readSelection()).toBeNull();
  });
  it('stops at the end of the answer', () => {
    select('#a2', '#typed');
    expect(readSelection()!.highlight).toBe('second part');
  });
  it('still works in the main area when the known selectors match nothing', () => {
    document.querySelectorAll('[data-message-author-role]').forEach((e) => e.removeAttribute('data-message-author-role'));
    select('#a1');
    expect(readSelection()).toMatchObject({ highlight: 'first part' });
    select('#nav');
    expect(readSelection()).toBeNull();
  });
});

describe('readChat and chatIdOf', () => {
  it('reads messages in order and finds the highlighted one', () => {
    document.body.innerHTML = `<main><div data-message-author-role="user">q1</div>
      <div data-message-author-role="assistant"><p id="x">a1</p></div><div data-message-author-role="user">q2</div></main>`;
    select('#x');
    expect(readChat(readSelection()!)).toEqual({ index: 1, messages: [
      { role: 'user', text: 'q1' }, { role: 'assistant', text: 'a1' }, { role: 'user', text: 'q2' }] });
  });
  it('accepts only lasting chat IDs', () => {
    const id = '11111111-2222-3333-4444-555555555555';
    expect(chatIdOf(`/c/${id}`)).toBe(id);
    expect(chatIdOf(`/g/g-abc-name/c/${id}`)).toBe(id);
    expect(chatIdOf(`/c/WEB:${id}`)).toBeNull();
    expect(chatIdOf('/')).toBeNull();
  });
});

describe('finding the answer in the side chat', () => {
  const prompt = 'My doubt: why?\n\nIt is about "x"\n\nKeep it short and simple.';
  const text = (p = prompt) => { const q = findQuestion(p); return q && plainText(answerAfter(q)).trim(); };
  const composer = '<form><div contenteditable="true">My doubt: why?</div></form><footer>ChatGPT can make mistakes</footer>';
  const mine = `<p>My doubt: why?</p><p>It is about "x"</p><p>Keep it short and simple.</p>`;

  it('works with the known names, even with a hidden label first', () => {
    document.body.innerHTML = `<main><div data-message-author-role="user"><b class="sr-only">You said:</b>${mine}</div>
      <div data-message-author-role="assistant">because</div>${composer}</main>`;
    expect(text()).toBe('because');
  });
  it('works by turns when message names are gone', () => {
    document.body.innerHTML = `<main><article>${mine}<span>12:52</span></article><article><h6 class="sr-only">ChatGPT said:</h6><p>because</p><button>Copy</button></article>${composer}</main>`;
    expect(text()).toBe('because');
  });
  it('works when every name is gone, and takes the newest answer', () => {
    document.body.innerHTML = `<main><div><div><div>${mine}</div></div><div><p>old</p></div><div><div>${mine}</div></div><div><p>because</p></div></div>${composer}</main>`;
    expect(text()).toBe('because');
  });
  // ChatGPT folds a long message and puts this button after it.
  it.each(['<button>Show more</button>', '<div role="button">Show more</div>', '<div><button><span>Show more</span></button></div>', '<span>Show more</span>'])(
    'does not take %s for the answer', (more) => {
      const wait = `<main><div><div><div>${mine}</div>${more}</div></div>`;
      document.body.innerHTML = `${wait}${composer}</main>`;
      expect(text()).toBe('');
      document.body.innerHTML = `${wait}<div><p>because</p></div>${composer}</main>`;
      expect(text()).toBe('because');
      document.body.innerHTML = `<main><div><div data-message-author-role="user">${mine}</div>${more}</div>${composer}</main>`;
      expect(text()).toBe('');
    });
  it('does not take the rest of a cut-off question for the answer', () => {
    document.body.innerHTML = `<main><article><p>My doubt: why?</p><p>It is about</p><button>Show more</button></article>${composer}</main>`;
    expect(text()).toBe('');
  });
  it('reads an answer once when turns are nested', () => {
    document.body.innerHTML = `<main><article>${mine}</article><article><div data-turn="assistant"><p>because</p></div></article>${composer}</main>`;
    expect(text()).toBe('because');
  });
  it('finds nothing before the answer starts', () => {
    document.body.innerHTML = `<main><div><div>${mine}</div></div>${composer}</main>`;
    expect(text()).toBe('');
  });
});

it('finds the rows of one chat in the list, and of no other', () => {
  const id = '11111111-2222-3333-4444-555555555555', other = id.replace('1', '9');
  const row = (i: string) => `<div data-sidebar-archive-key="k" class="${i}"><div data-sidebar-archive-chatgpt-id="${i}">x</div></div><a class="${i}" href="/c/${i}">x</a>`;
  document.body.innerHTML = `<nav>${row(id)}${row(other)}</nav><main><a href="/c/${id}">a link in an answer</a></main>`;
  const found = chatRows(id).flatMap((s) => [...document.querySelectorAll(s)]);
  expect(found).toHaveLength(3);
  expect(found.every((el) => el.closest(`[class="${id}"]`))).toBe(true);
  expect(chatRows('x"] , body')).toEqual([]);
});

describe('reading earlier answers', () => {
  const starter = (doubt: string, quote: string) => `<p>My doubt: ${doubt}</p><p>It is about "${quote}"</p><p>Keep it short.</p>`;
  const asked = [
    { id: 'a', text: 'why?', at: 1, quote: 'redlight' }, { id: 'b', text: 'more', at: 2 },
    { id: 'c', text: 'why?', at: 3, quote: 'bluelight' }, { id: 'd', text: 'more', at: 4 }, { id: 'gone', text: 'deleted', at: 5 }];
  const chat: [string, string][] = [[starter('why?', 'red light'), 'A'], ['<p>more</p>', 'B'], ['<p>I typed this myself</p>', 'X'],
    [starter('why?', 'blue light'), 'C'], ['<p>more</p>', 'D']];
  const read = () => [...matchAnswers(asked, readExchanges(asked))].map(([id, nodes]) => `${id}:${plainText(nodes).trim()}`);

  it('gives each question its own answer, even when the words repeat', () => {
    document.body.innerHTML = `<main>${chat.map(([q, a]) =>
      `<article><div data-message-author-role="user">${q}</div><button>Show more</button></article><article><div data-message-author-role="assistant"><p>${a}</p></div></article>`).join('')}</main>`;
    expect(read()).toEqual(['a:A', 'b:B', 'c:C', 'd:D']);
  });
  it('works when every name is gone', () => {
    document.body.innerHTML = `<main>${chat.filter(([, a]) => a !== 'X').map(([q, a]) => `<div><div>${q}</div></div><div><p>${a}</p></div>`).join('')}</main>`;
    expect(read()).toEqual(['a:A', 'b:B', 'c:C', 'd:D']);
  });
});

describe("ChatGPT's page design of December 2026", () => {
  const turn = (q: string, a: string) => `<div data-turn-key="${q}"><div><div data-user-message-bubble="true"><p>${q}</p></div></div><span>7:54 PM</span>
    <div><div data-markdown-text-style="assistant-message"><p>${a}</p></div><div class="card">chart of ${a}</div></div><button>Copy</button></div>`;
  beforeEach(() => { document.body.innerHTML = `<main><div>one two</div>${turn('first', 'A')}${turn('second', 'B')}</main>`; });
  it('finds the newest answer and the earlier ones', () => {
    expect(plainText(answerAfter(findQuestion('second')!)).trim()).toBe('B');
    expect(readExchanges([]).map((e) => [e.key, e.text, plainText(e.nodes).trim()])).toEqual([['first', 'first', 'A'], ['second', 'second', 'B']]);
  });
  it('accepts highlights in answers and cards, but not in questions', () => {
    select('[data-markdown-text-style] p');
    expect(readSelection()?.answer).toBe('A');
    expect(readChat(readSelection()!)).toMatchObject({ index: 1, messages: [{ role: 'user', text: 'first' }, { role: 'assistant', text: 'A' }, {}, {}] });
    select('.card');
    expect(readSelection()?.highlight).toBe('chart of A');
    select('[data-user-message-bubble] p');
    expect(readSelection()).toBeNull();
  });
  it('reads all of the code when only a part is drawn', () => {
    document.body.innerHTML = `<main>${turn('q', '')}</main>`;
    document.querySelector('[data-markdown-text-style]')!.innerHTML = `<p>Example:</p><div data-markdown-copy="code-block" data-markdown-copy-text="chain = prompt | llm\nchain.invoke()\n"><div>Python</div><pre><code>chain =</code></pre></div>`;
    const expected = [{ tag: 'p', children: ['Example:'] }, { tag: 'pre', children: ['chain = prompt | llm\nchain.invoke()'] }];
    expect(newestAnswer()).toEqual(expected);
    expect(answerAfter(findQuestion('q')!).slice(0, 2)).toEqual(expected);
  });
  // For Python and the like, ChatGPT puts a real editor in the answer, which draws only a part of the code.
  const editor = (copy: string) => `<p>Example:</p><div data-language="python" ${copy}><div data-code-block="" data-markdown-copy="code-block"><div>Python</div>
    <div class="cm-editor"><div class="cm-content" contenteditable="true" role="textbox"><div class="cm-line">chain</div></div></div></div></div><p>Done.</p>`;
  const withCode = (html: string) => {
    document.body.innerHTML = `<main>${turn('q', '')}</main>`;
    document.querySelector('[data-markdown-text-style]')!.innerHTML = html;
  };
  it('reads an answer that has a code editor in it', () => {
    withCode(editor('data-chatgpt-copy-code="chain = prompt | llm\nchain.invoke()\n"'));
    const expected = [{ tag: 'p', children: ['Example:'] }, { tag: 'pre', children: ['chain = prompt | llm\nchain.invoke()'] }, { tag: 'p', children: ['Done.'] }];
    expect(answerAfter(findQuestion('q')!)).toEqual(expected);
    expect(newestAnswer()).toEqual(expected);
  });
  it('reads the drawn code, without the title bar, when the full code is not given', () => {
    withCode(editor(''));
    expect(answerAfter(findQuestion('q')!)[1]).toEqual({ tag: 'pre', children: ['chain'] });
    withCode('<div data-markdown-copy="code-block"><div>Foo</div><div><code>a\nb</code></div></div>');
    expect(answerAfter(findQuestion('q')!)).toEqual([{ tag: 'pre', children: ['a\nb'] }]);
  });
  it('accepts highlights in a code editor, and never takes it for the prompt box', () => {
    withCode(editor(''));
    select('.cm-line');
    expect(readSelection()?.highlight).toBe('chain');
    document.querySelectorAll('.cm-content').forEach((el) => { el.getBoundingClientRect = () => new DOMRect(0, 0, 300, 300); });
    expect(findPromptBox()).toBeNull();
  });
  it('does not take the time or a Thinking label for the answer', () => {
    document.body.innerHTML = `<main><div data-turn-key="x"><div><div data-user-message-bubble="true"><p>q</p></div></div><span>7:54 PM</span><span role="status">Thinking</span></div></main>`;
    expect(answerAfter(findQuestion('q')!)).toEqual([]);
  });
  it('still finds the newest answer when its question was removed', () => {
    [...document.querySelectorAll('[data-user-message-bubble]')].at(-1)!.remove();
    expect(plainText(newestAnswer())).toBe('B');
  });
});

describe('temporary chats and deleted chats', () => {
  const id = '11111111-2222-3333-4444-555555555555';
  it('knows a temporary chat by its address', () => {
    expect(site.isTemporary('?temporary-chat=true')).toBe(true);
    expect(site.isTemporary('?a=1&temporary-chat=true')).toBe(true);
    expect(site.isTemporary('')).toBe(false);
    expect(site.isTemporary('?temporary-chat=false')).toBe(false);
  });
  it('knows which chat a row in the list belongs to, in both designs', () => {
    document.body.innerHTML = `
      <div data-sidebar-archive-key="k"><div data-sidebar-archive-chatgpt-id="${id}">A</div><button id="new">...</button></div>
      <nav><a href="/c/${id}">B<button id="old">...</button></a><a href="/library" id="other">Library</a></nav><main><p id="text">x</p></main>`;
    const of = (q: string) => chatOfRow(document.querySelector(q)!);
    expect(of('#new')).toBe(id);
    expect(of('#old')).toBe(id);
    expect(of('#other')).toBeNull();
    expect(of('#text')).toBeNull();
  });
  it('recognises only the button that really deletes a chat', () => {
    document.body.innerHTML = `
      <div role="dialog"><form><button type="button" id="cancel">Cancel</button><button type="submit" id="new"><span>Delete chat</span></button></form></div>
      <div role="dialog"><button data-testid="delete-conversation-confirm-button" id="old">Delete</button></div>
      <div role="dialog"><form><button type="submit" data-archive-confirm-button="true" id="archive">Archive</button></form></div>
      <div role="menu"><button id="menu">Delete chat</button></div>`;
    const is = (q: string) => confirmsDelete(document.querySelector(q)!);
    expect(is('#new span')).toBe(true);
    expect(is('#old')).toBe(true);
    for (const q of ['#cancel', '#archive', '#menu']) expect(is(q)).toBe(false);
  });
});
