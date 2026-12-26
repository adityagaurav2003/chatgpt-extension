import { FIRST_LIMITS, LATER_LIMITS } from '../../shared/config';
import { type PageSelection, readChat } from '../page';
import { drawHighlight, ICONS, keepFocus, mount, placeNear, setKeyHandler } from '../ui';
import { buildPrompt } from './context';
import { closeAnswer, openAnswer } from './answerBubble';
import { prepare } from './sideFrame';

export type AskBox = { move: () => void; close: () => void };

export function openAskBox(selected: PageSelection, onClose: () => void): AskBox {
  closeAnswer();
  prepare().catch((error) => console.error('[Side Window]', error));
  const layer = mount('box');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', 'Ask a doubt');
  layer.innerHTML = `
    <textarea rows="1" aria-label="Your doubt" placeholder="What is your doubt?"></textarea>
    <button class="send" type="button" aria-label="Ask" title="Ask (Enter)">${ICONS.up}</button>`;
  const input = layer.querySelector('textarea')!;
  const button = layer.querySelector('button')!;

  // Focusing our input hides the browser's own selection, so draw it ourselves.
  drawHighlight(selected.range);

  const move = () => { placeNear(layer, selected.range); };
  const resized = new ResizeObserver(move); // the box grows while typing
  resized.observe(layer);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    drawHighlight(null);
    resized.disconnect();
    setKeyHandler(null);
    layer.remove();
    onClose();
  };

  const submit = () => {
    const question = input.value.trim() || 'Explain this simply.';
    close();
    const makeDoubt = (doubt: string) => {
      const about = { ...readChat(selected), highlight: selected.highlight, position: selected.position, doubt };
      return { id: crypto.randomUUID(), first: buildPrompt(about, FIRST_LIMITS), later: buildPrompt(about, LATER_LIMITS) };
    };
    openAnswer(makeDoubt, question, selected.range);
  };

  setKeyHandler((event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if (event.key === 'Enter' && !event.shiftKey && event.composedPath()[0] !== button) {
      event.preventDefault();
      submit();
    }
  });
  button.addEventListener('click', () => submit());
  move();
  keepFocus(input);
  input.focus({ preventScroll: true });
  return { move, close };
}
