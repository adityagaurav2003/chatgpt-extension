/**
 * While the side chat is hidden, nothing in it may take the focus, or the user's typing would land in it.
 * `inert` on the frame does not stop the page inside from focusing itself, so copy it to the page.
 */
let borrowing = false;
const frame = () => window.frameElement as HTMLElement | null;

export function stayQuiet(): void {
  const outer = frame();
  if (!outer) return;
  const sync = () => {
    const quiet = outer.inert && !borrowing;
    if (document.documentElement.inert !== quiet) document.documentElement.inert = quiet;
  };
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(outer, { attributes: true, attributeFilter: ['inert'] });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['inert'] });
}

/** The site's box accepts text only while it has the focus. Borrows the focus for a moment, then gives it back. */
export async function withFocus<T>(job: () => Promise<T>): Promise<T> {
  const outer = frame();
  if (!outer?.inert) return job(); // the side chat is being shown, so it may keep the focus
  const layer = outer.parentElement;
  const root = outer.getRootNode() as ShadowRoot;
  const previous = (root.activeElement ?? outer.ownerDocument.activeElement) as HTMLElement | null;
  borrowing = true;
  layer?.removeAttribute('inert');
  outer.inert = false;
  document.documentElement.inert = false;
  try {
    return await job();
  } finally {
    borrowing = false;
    outer.inert = true;
    layer?.setAttribute('inert', '');
    document.documentElement.inert = true;
    previous?.focus({ preventScroll: true });
  }
}
