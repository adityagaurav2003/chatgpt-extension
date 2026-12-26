// The bubble with the question and its answer, drawn in our own style.
import { drawNodes } from '../../shared/answer';
import type { Doubt, Progress } from '../../shared/types';
import { drawHighlight, ICONS, keepFocus, makeDraggable, mount, placeBeside, setKeyHandler } from '../ui';
import { ask, showFrame } from './sideFrame';

let bubble: HTMLElement | null = null;

export function closeAnswer(): void {
  if (!bubble) return;
  bubble.remove();
  bubble = null;
  setKeyHandler(null);
  drawHighlight(null);
}

export function openAnswer(makeDoubt: (question: string) => Doubt, question: string, range: Range): void {
  closeAnswer();
  const el = mount('answer');
  bubble = el;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Answer to your doubt');
  el.innerHTML = `
    <div class="bar"><span class="title"></span><button type="button" aria-label="Close" title="Close (Esc)">${ICONS.close}</button></div>
    <div class="body" tabindex="0" aria-live="polite"></div>
    <div class="follow"><textarea rows="1" aria-label="Ask a follow-up" placeholder="Ask a follow-up"></textarea>
      <button class="send" type="button" aria-label="Ask" title="Ask (Enter)">${ICONS.up}</button></div>`;
  const body = el.querySelector<HTMLElement>('.body')!;
  const input = el.querySelector('textarea')!;
  const send = el.querySelector<HTMLElement>('.send')!;
  const close = el.querySelector<HTMLElement>('.bar button')!;
  el.querySelector('.title')!.textContent = question;

  const start = (doubt: Doubt, shownQuestion?: string) => {
    if (shownQuestion) {
      const q = document.createElement('div');
      q.className = 'question';
      q.textContent = shownQuestion;
      body.append(q);
      requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
    }
    const turn = document.createElement('div');
    turn.className = 'turn';
    turn.innerHTML = '<div class="wait" role="status" aria-label="Waiting for the answer"><i></i><i></i><i></i></div>';
    body.append(turn);
    const show = (progress: Progress) => {
      if (progress.kind === 'answer') {
        turn.replaceChildren(drawNodes(progress.nodes));
        turn.classList.toggle('writing', !progress.done);
        return;
      }
      const note = document.createElement('p');
      note.className = 'problem';
      note.textContent = progress.text;
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'link';
      open.textContent = 'Show ChatGPT';
      open.addEventListener('click', () => showFrame(true));
      turn.replaceChildren(note, open);
    };
    ask(doubt, show).catch((error) => {
      console.error('[Side Window]', error);
      show({ kind: 'problem', id: doubt.id, text: 'The extension was updated. Reload this page and ask again.' });
    });
  };

  const followUp = () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    // The side chat already knows the context, so only the words themselves are sent.
    start({ ...makeDoubt(text), later: text }, text);
  };
  send.addEventListener('click', followUp);
  close.addEventListener('click', closeAnswer);
  setKeyHandler((event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') { event.preventDefault(); closeAnswer(); }
    else if (event.key === 'Enter' && !event.shiftKey && event.composedPath()[0] === input) { event.preventDefault(); followUp(); }
  });
  makeDraggable(el, el.querySelector<HTMLElement>('.bar')!);
  placeBeside(el, range);
  drawHighlight(range);
  keepFocus(input);
  input.focus({ preventScroll: true });
  start(makeDoubt(question));
}
