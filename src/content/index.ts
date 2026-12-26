import { FRAME_NAME } from '../shared/config';
import { onTabEvent, request } from '../shared/messages';
import { startAskButton } from './main/askButton';
import { startSideChat } from './main/sideFrame';
import { askWaiting } from './side/fillPrompt';
import { stayQuiet } from './side/stayQuiet';
import { trackChatId } from './side/trackChatId';
import { guardKeyboard, watchForUpdate } from './ui';

const report = (error: unknown) => console.error('[Side Window]', error);

if (window === window.top) {
  guardKeyboard(); // first, before the page adds its own key listeners
  startAskButton();
  startSideChat();
  watchForUpdate();
} else if (window.name === FRAME_NAME) {
  stayQuiet();
  onTabEvent((message) => { if (message.event === 'doubt') askWaiting().catch(report); });
  request('sideReady', {}).catch(report);
  trackChatId();
  askWaiting().catch(report);
}
