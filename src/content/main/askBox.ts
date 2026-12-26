import type { PageSelection } from '../page';
import { drawHighlight, ICONS, keepFocus, mount, placeNear, setKeyHandler } from '../ui';
import { closeAnswer, openAnswer } from './answerBubble';

export type AskBox = { move: () => void; close: () => void };

export function openAskBox(selected: PageSelection, onClose: () => void): AskBox {
  closeAnswer();
  const layer = mount('box');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', 'Ask Side Window');
  layer.innerHTML = `${ICONS.logo}
    <textarea rows="1" aria-label="Your doubt" placeholder="Ask Side Window…"></textarea>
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
    openAnswer(selected, question);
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
