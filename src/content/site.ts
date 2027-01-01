// The two sites the extension works on, and everything that differs between them.
import chatgptSelectors from '../../selectors.chatgpt.json';
import claudeSelectors from '../../selectors.claude.json';
import type { Selectors } from '../shared/types';

export type Site = {
  name: string;
  selectors: Selectors;
  /** The address of a new chat that the site does not save or list anywhere. */
  temporary: string;
  isTemporary: (search: string) => boolean;
  /** The start of a chat's address, before its ID. */
  chatPath: string;
  /** The button that confirms a delete, inside a dialog. */
  deleteButton: string;
};

const CHATGPT: Site = {
  name: 'ChatGPT',
  selectors: chatgptSelectors,
  temporary: '/?temporary-chat=true',
  isTemporary: (search) => new URLSearchParams(search).get('temporary-chat') === 'true',
  chatPath: '/c/',
  deleteButton: 'button[type="submit"]',
};

const CLAUDE: Site = {
  name: 'Claude',
  selectors: claudeSelectors,
  temporary: '/new?incognito',
  isTemporary: (search) => new URLSearchParams(search).has('incognito'),
  chatPath: '/chat/',
  deleteButton: 'button',
};

export const site: Site = location.hostname === 'claude.ai' ? CLAUDE : CHATGPT;
