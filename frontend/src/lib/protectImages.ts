/* Image protection: stops the everyday ways of saving a picture from the site.
   - Right-click / long-press "Save image as…" and "Copy image" are blocked on pictures, video and CSS background images.
   - Dragging a picture to the desktop or another tab is blocked.
   - Pictures cannot be selected or highlighted, which also removes the mobile "hold to save" sheet (see index.css).
   Text, forms and links keep their normal menus.
   Be aware: a browser has to download an image to show it, so this deters casual saving but cannot stop screenshots or
   developer tools. For stronger protection, serve images as watermarked, low-resolution versions. */

const MEDIA = 'img, picture, video, canvas, image, [data-protect]';

function hasBackgroundImage(el: Element | null): boolean {
  for (let depth = 0; el && depth < 4; depth += 1, el = el.parentElement) {
    if (getComputedStyle(el).backgroundImage.includes('url(')) return true;
  }
  return false;
}

function isImageTarget(t: EventTarget | null): boolean {
  if (!(t instanceof Element)) return false;
  if (t.closest('input, textarea, [contenteditable="true"]')) return false;
  return Boolean(t.closest(MEDIA)) || hasBackgroundImage(t);
}

function lock(root: ParentNode): void {
  root.querySelectorAll?.('img').forEach((img) => {
    if (img.draggable) img.draggable = false;
    img.setAttribute('oncontextmenu', 'return false');
  });
}

export function installImageProtection(): () => void {
  const block = (e: Event) => { if (isImageTarget(e.target)) e.preventDefault(); };
  document.addEventListener('contextmenu', block, true);
  document.addEventListener('dragstart', block, true);
  // Some browsers start a drag from a selection that contains an image.
  document.addEventListener('selectstart', (e) => { if (e.target instanceof Element && e.target.closest('img, picture')) e.preventDefault(); }, true);

  lock(document);
  const observer = new MutationObserver((records) => {
    for (const r of records) r.addedNodes.forEach((n) => {
      if (n instanceof HTMLImageElement) { n.draggable = false; n.setAttribute('oncontextmenu', 'return false'); }
      else if (n instanceof Element) lock(n);
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  return () => { document.removeEventListener('contextmenu', block, true); document.removeEventListener('dragstart', block, true); observer.disconnect(); };
}
