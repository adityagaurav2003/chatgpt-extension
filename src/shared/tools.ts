export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Without spaces and line breaks, as the same text can be spaced differently in two places. */
export const squash = (s: string) => s.replace(/\s+/g, '');
export const report = (error: unknown) => console.error('[Side Window]', error);
