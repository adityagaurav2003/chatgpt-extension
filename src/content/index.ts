import { FRAME_NAME } from '../shared/config';
import { onTabEvent, request } from '../shared/messages';
import { startAskButton } from './main/askButton';
import { hideSideChats } from './main/hideChats';
import { startMarks } from './main/marks';
import { startSideChat } from './main/sideFrame';
import { askWaiting } from './side/fillPrompt';
import { readAnswers } from './side/readAnswers';
import { stayQuiet } from './side/stayQuiet';
import { trackChatId } from './side/trackChatId';
import { guardKeyboard, watchForUpdate } from './ui';

const report = (error: unknown) => console.error('[Side Window]', error);

if (window === window.top) {
  guardKeyboard(); // first, before the page adds its own key listeners
  startAskButton();
  hideSideChats();
  startMarks();
  startSideChat();
  watchForUpdate();
} else if (window.name === FRAME_NAME) {
  stayQuiet();
  onTabEvent((message) => {
    if (message.event === 'doubt') askWaiting().catch(report);
    if (message.event === 'read') readAnswers(message.questions, message.wanted).catch(report);
  });
  request('sideReady', {}).catch(report);
  trackChatId();
  askWaiting().catch(report);
}
