// The bubble with the question and its answer, drawn in our own style.
import { drawNodes } from '../../shared/answer';
import { FIRST_LIMITS, LATER_LIMITS } from '../../shared/config';
import type { Doubt, Mark, Progress, Question } from '../../shared/types';
import { type PageSelection, readChat } from '../page';
import { drawHighlight, ICONS, keepFocus, makeDraggable, mount, placeBeside, setKeyHandler } from '../ui';
import { buildPrompt } from './context';
import { addMark, allQuestions, removeMark, saveMark } from './marks';
import { ask, readAgain, showFrame } from './sideFrame';

let bubble: HTMLElement | null = null;
/** Draws the answers in the open bubble, by question ID. */
const views = new Map<string, (progress: Progress) => void>();
/** Answers seen since this page was loaded. Kept in memory only, never stored. */
const latest = new Map<string, Progress>();
const asked = new Set<string>();

const receive = (progress: Progress) => {
  latest.set(progress.id, progress);
  views.get(progress.id)?.(progress);
};

export function closeAnswer(): void {
  if (!bubble) return;
  bubble.remove();
  bubble = null;
  views.clear();
  setKeyHandler(null);
  drawHighlight(null);
}

/** The side chat is being replaced, so unfinished answers will not arrive here. They are read again when needed. */
export function forgetUnfinished(): void {
  closeAnswer();
  asked.clear();
  for (const [id, progress] of latest) if (progress.kind !== 'answer' || !progress.done) latest.delete(id);
}

function makeDoubt(selected: PageSelection, question: Question): Doubt {
  const about = { ...readChat(selected), highlight: selected.highlight, position: selected.position, doubt: question.text };
  // The side chat already knows the context of a follow-up, so only the words themselves are sent.
  return { id: question.id, first: buildPrompt(about, FIRST_LIMITS), later: question.quote ? buildPrompt(about, LATER_LIMITS) : question.text };
}

/** Asks a new doubt and marks the highlight. */
export function openAnswer(selected: PageSelection, text: string): void {
  const mark = addMark(selected);
  openBubble(mark, selected, text).askNow(text, selected.highlight);
}

/** Shows the doubts of a mark again. */
export function openMark(mark: Mark, selected: PageSelection): void {
  const { showTurn } = openBubble(mark, selected, mark.questions[0]?.text ?? '');
  mark.questions.forEach((question, i) => showTurn(question, i > 0));
  const missing = mark.questions.map((q) => q.id).filter((id) => !asked.has(id) && latest.get(id)?.kind !== 'answer');
  if (missing.length) void readAgain(allQuestions(), missing, receive);
}

function openBubble(mark: Mark, selected: PageSelection, title: string) {
  closeAnswer();
  const el = mount('answer');
  bubble = el;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Side Window: answer to your doubt');
  el.innerHTML = `
    <div class="bar">${ICONS.logo}<span class="title"></span>
      <button class="remove" type="button" aria-label="Remove this mark" title="Remove this mark">${ICONS.bin}</button>
      <button class="close" type="button" aria-label="Close" title="Close (Esc)">${ICONS.close}</button></div>
    <div class="body" tabindex="0" aria-live="polite"></div>
    <div class="follow"><textarea rows="1" aria-label="Ask a follow-up" placeholder="Ask a follow-up"></textarea>
      <button class="send" type="button" aria-label="Ask" title="Ask (Enter)">${ICONS.up}</button></div>`;
  const body = el.querySelector<HTMLElement>('.body')!;
  const input = el.querySelector('textarea')!;
  el.querySelector('.title')!.textContent = title;

  /** Adds a question and the place for its answer. */
  const showTurn = (question: Question, withHeading: boolean) => {
    if (withHeading) {
      const heading = document.createElement('div');
      heading.className = 'question';
      heading.textContent = question.text;
      body.append(heading);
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
    views.set(question.id, show);
    const known = latest.get(question.id);
    if (known && (known.kind === 'answer' || asked.has(question.id))) show(known);
  };

  /** `highlight` is given for a new doubt, and left out for a follow-up. */
  const askNow = (text: string, highlight?: string) => {
    const quote = highlight?.replace(/\s+/g, '').slice(0, 40);
    const question: Question = { id: crypto.randomUUID(), text, at: Date.now(), ...(quote ? { quote } : {}) };
    mark.questions.push(question);
    saveMark(mark);
    asked.add(question.id);
    showTurn(question, !quote);
    if (!quote) requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
    ask(makeDoubt(selected, question), receive).catch((error) => {
      console.error('[Side Window]', error);
      receive({ kind: 'problem', id: question.id, text: 'The extension was updated. Reload this page and ask again.' });
    });
  };

  const followUp = () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    askNow(text);
  };
  el.querySelector('.send')!.addEventListener('click', followUp);
  el.querySelector('.close')!.addEventListener('click', closeAnswer);
  el.querySelector('.remove')!.addEventListener('click', () => { closeAnswer(); removeMark(mark); });
  setKeyHandler((event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') { event.preventDefault(); closeAnswer(); }
    else if (event.key === 'Enter' && !event.shiftKey && event.composedPath()[0] === input) { event.preventDefault(); followUp(); }
  });
  makeDraggable(el, el.querySelector<HTMLElement>('.bar')!);
  placeBeside(el, selected.range);
  drawHighlight(selected.range);
  keepFocus(input);
  input.focus({ preventScroll: true });
  return { showTurn, askNow };
}
