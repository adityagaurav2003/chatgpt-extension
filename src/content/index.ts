import { FRAME_NAME, OLD_FRAME_NAME } from '../shared/config';
import { onTabEvent, request } from '../shared/messages';
import { startAskButton } from './main/askButton';
import { forgetDeletedChats } from './main/deletedChats';
import { hideSideChats } from './main/hideChats';
import { startMarks } from './main/marks';
import { startSideChat } from './main/sideFrame';
import { askWaiting } from './side/fillPrompt';
import { readAnswers } from './side/readAnswers';
import { stayQuiet } from './side/stayQuiet';
import { guardKeyboard, watchForUpdate } from './ui';

const report = (error: unknown) => console.error('[Side Window]', error);

if (window === window.top) {
  guardKeyboard(); // first, before the page adds its own key listeners
  startAskButton();
  hideSideChats();
  forgetDeletedChats();
  startMarks();
  startSideChat();
  watchForUpdate();
} else if (window.name === FRAME_NAME) {
  stayQuiet();
  onTabEvent((message) => {
    if (message.event === 'doubt') askWaiting().catch(report);
  });
  request('sideReady', { old: false }).catch(report);
  askWaiting().catch(report);
} else if (window.name === OLD_FRAME_NAME) {
  stayQuiet();
  onTabEvent((message) => {
    if (message.event === 'read') readAnswers(message.questions, message.wanted).catch(report);
  });
  request('sideReady', { old: true }).catch(report);
}
