/** Every doubt starts with this, so it can be found again in the side chat. */
export const DOUBT_LABEL = 'My doubt:';
/** First doubt in a side chat: as much of the loaded chat as fits. */
export const FIRST_LIMITS = { max: 40_000, reach: Infinity };
/** Later doubts: only messages up to `reach` places from the highlighted answer. */
export const LATER_LIMITS = { max: 8_000, reach: 2 };
/** Marks our own frame, so the script knows it is inside the side chat. */
export const FRAME_NAME = 'chatgpt-side-window';
/** A frame that only reads answers from a side chat made before version 1.2, when they were ordinary chats. */
export const OLD_FRAME_NAME = 'chatgpt-side-window-old';
