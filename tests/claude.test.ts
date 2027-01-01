// @vitest-environment-options { "url": "https://claude.ai/new" }
import { beforeEach, describe, expect, it } from 'vitest';
import { plainText } from '../src/shared/answer';
import { buildPrompt } from '../src/content/main/context';
import { answerAfter, chatIdOf, chatOfRow, chatRows, confirmsDelete, findPromptBox, findQuestion, findSendButton, isWriting, readChat, readSelection } from '../src/content/page';
import { site } from '../src/content/site';

const ID = '11111111-2222-4333-8444-555555555555';
const user = (text: string) => `<div data-testid="transcript-row"><div role="article"><div data-cds="UserMessage"><div data-testid="user-message"><p>${text}</p></div>
  <div data-testid="user-message-actions"><button>Show message actions</button></div></div></div></div>`;
const answer = (html: string, streaming = false) => `<div data-testid="transcript-row"><div role="article"><div data-testid="assistant-message" data-cds="AssistantMessage" data-is-streaming="${streaming}">
  <div data-cds="TurnStatus"><span>Thought about it</span><button>open</button></div><span class="sr-only">Claude responded:</span>
  ${html && `<div data-cds="Prose" class="prose"><div class="standard-markdown">${html}</div></div>`}
  <div data-testid="message-actions" role="toolbar"><button>Copy</button><time>10:30</time></div></div></div></div>`;
const composer = '<div id="static-composer"><textarea></textarea></div><div data-testid="chat-input" contenteditable="true" role="textbox"></div><button data-testid="chat-input-send" aria-label="Send message"></button>';

beforeEach(() => {
  getSelection()?.removeAllRanges();
  Element.prototype.getBoundingClientRect = () => ({ width: 100, height: 20, bottom: 700, top: 680 }) as DOMRect;
});

describe('Claude', () => {
  it('is detected from the address', () => {
    expect(site.name).toBe('Claude');
    expect(site.isTemporary('?incognito')).toBe(true);
    expect(site.isTemporary('')).toBe(false);
  });
  it('reads the chat without labels and buttons', () => {
    document.body.innerHTML = `<main>${user('q1')}${answer('<p id="x">a1</p>')}${user('q2')}</main>`;
    const text = document.querySelector('#x')!.firstChild!;
    getSelection()!.setBaseAndExtent(text, 0, text, 2);
    const selected = readSelection()!;
    expect(selected).toMatchObject({ highlight: 'a1', answer: 'a1' });
    const chat = readChat(selected);
    expect(chat).toEqual({ index: 1, messages: [{ role: 'user', text: 'q1' }, { role: 'assistant', text: 'a1' }, { role: 'user', text: 'q2' }] });
    const prompt = buildPrompt({ ...chat, highlight: 'a1', position: 0, doubt: 'why?' }, { max: 9000, reach: 9 });
    expect(prompt).toContain('Claude (the answer I am reading): a1');
    expect(prompt).not.toContain('ChatGPT');
  });
  it('reads only the text of the answer, and nothing while Claude thinks', () => {
    document.body.innerHTML = `<main>${user('My doubt: why?')}${answer('', true)}${composer}</main>`;
    expect(plainText(answerAfter(findQuestion('My doubt: why?')!)).trim()).toBe('');
    expect(isWriting()).toBe(true);
    document.body.innerHTML = `<main>${user('My doubt: why?')}${answer('<p>Because.</p><div><div>python</div><pre><code>x = 1\ny = 2</code></pre></div>')}${composer}</main>`;
    const nodes = answerAfter(findQuestion('My doubt: why?')!);
    expect(nodes).toContainEqual({ tag: 'p', children: ['Because.'] });
    expect(nodes).toContainEqual({ tag: 'pre', children: ['x = 1\ny = 2'] });
    expect(plainText(nodes)).not.toMatch(/Thought|Copy|responded|10:30/);
    expect(isWriting()).toBe(false);
  });
  it('finds the real box and the send button', () => {
    document.body.innerHTML = `<main>${composer}</main>`;
    expect(findPromptBox()?.dataset.testid).toBe('chat-input');
    expect(findSendButton()?.dataset.testid).toBe('chat-input-send');
    document.querySelector('[data-testid="chat-input"]')!.remove();
    expect(findPromptBox()).toBeNull(); // the placeholder box is not used
  });
  it('knows chats, their rows and a confirmed delete', () => {
    expect(chatIdOf(`/chat/${ID}`)).toBe(ID);
    expect(chatIdOf('/new')).toBeNull();
    document.body.innerHTML = `<aside><div data-row-key="chat:${ID}"><a href="/chat/${ID}">one</a><button id="more"></button></div></aside>
      <div role="dialog"><h2 id="title">Delete chat?</h2><button id="no">Cancel</button><button id="yes">Delete</button></div>`;
    expect(chatOfRow(document.querySelector('#more')!)).toBe(ID);
    expect(chatRows(ID).some((row) => document.querySelector(row))).toBe(true);
    expect(['#title', '#no', '#yes'].map((s) => confirmsDelete(document.querySelector(s)!))).toEqual([false, false, true]);
  });
});
