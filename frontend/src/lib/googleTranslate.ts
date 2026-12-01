/**
 * Whole-site translation with the Google Website Translator widget. Online only: the widget script comes from Google.
 * It is machine translation. It is NOT clinically reviewed, so clinical and consent wording must still be checked by qualified people.
 * Everything visible on the page (including any patient details shown to staff) is sent to Google while translation is on.
 */
export interface Lang { code: string; label: string; native: string; rtl?: boolean }

export const LANGUAGES: Lang[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'or', label: 'Odia', native: 'ଓଡ଼ିଆ' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'ur', label: 'Urdu', native: 'اردو', rtl: true },
  { code: 'ar', label: 'Arabic', native: 'العربية', rtl: true },
  { code: 'tl', label: 'Tagalog', native: 'Tagalog' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'zh-CN', label: 'Chinese', native: '中文' },
];

const COOKIE = 'googtrans';
const SCRIPT_ID = 'google-translate-script';
const HOST_ID = 'google_translate_element';

declare global {
  interface Window { googleTranslateElementInit?: () => void; google?: { translate?: { TranslateElement: new (o: Record<string, unknown>, id: string) => unknown } } }
}

export function currentLanguage(): string {
  const m = document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]*)`));
  const code = m ? decodeURIComponent(m[1]!).split('/')[2] : undefined;
  return code && LANGUAGES.some((l) => l.code === code) ? code : 'en';
}

function writeCookie(value: string | null) {
  const host = location.hostname;
  const expires = value === null ? 'Thu, 01 Jan 1970 00:00:00 GMT' : '';
  const v = value ?? '';
  document.cookie = `${COOKIE}=${v}; path=/;${expires ? ` expires=${expires};` : ''}`;
  if (host.includes('.')) document.cookie = `${COOKIE}=${v}; path=/; domain=.${host};${expires ? ` expires=${expires};` : ''}`;
}

export const isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine);

let guarded = false;
/** Google wraps text in <font> tags. Without these guards React can throw "removeChild" errors on pages it re-renders. */
export function installDomGuards(): void {
  if (guarded || typeof Node === 'undefined') return;
  guarded = true;
  const removeChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T { if (child.parentNode !== this) return child; return removeChild.call(this, child) as T; };
  const insertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T { if (ref && ref.parentNode !== this) return node; return insertBefore.call(this, node, ref) as T; };
}

export function applyDirection(code: string): void {
  const rtl = LANGUAGES.find((l) => l.code === code)?.rtl ?? false;
  document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr');
}

let loading: Promise<void> | null = null;
function loadWidget(): Promise<void> {
  if (window.google?.translate && document.querySelector('.goog-te-combo')) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    installDomGuards();
    let host = document.getElementById(HOST_ID);
    if (!host) { host = document.createElement('div'); host.id = HOST_ID; host.setAttribute('translate', 'no'); host.style.cssText = 'position:absolute;left:-9999px;top:0;height:0;overflow:hidden'; document.body.appendChild(host); }
    const timer = window.setTimeout(() => { loading = null; reject(new Error('timeout')); }, 10_000);
    window.googleTranslateElementInit = () => {
      window.clearTimeout(timer);
      new window.google!.translate!.TranslateElement({ pageLanguage: 'en', autoDisplay: false, includedLanguages: LANGUAGES.map((l) => l.code).join(',') }, HOST_ID);
      resolve();
    };
    const s = document.createElement('script');
    s.id = SCRIPT_ID; s.async = true; s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    s.onerror = () => { window.clearTimeout(timer); loading = null; s.remove(); reject(new Error('blocked')); };
    document.head.appendChild(s);
  });
  return loading;
}

function setCombo(code: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let tries = 0;
    const tick = () => {
      const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
      if (combo) { combo.value = code; combo.dispatchEvent(new Event('change')); resolve(); return; }
      if (++tries > 40) { reject(new Error('widget not ready')); return; }
      window.setTimeout(tick, 150);
    };
    tick();
  });
}

/** Switch the whole site to `code`. Throws a readable Error when offline or when Google cannot be reached. */
export async function applyLanguage(code: string): Promise<void> {
  if (code === 'en') {
    const wasTranslated = currentLanguage() !== 'en' || document.documentElement.classList.contains('translated-ltr') || document.documentElement.classList.contains('translated-rtl');
    writeCookie(null); applyDirection('en');
    if (wasTranslated) location.reload(); // the widget cannot cleanly undo itself without a reload
    return;
  }
  if (!isOnline()) throw new Error('Translation needs an internet connection. The site stays in English while you are offline.');
  writeCookie(`/en/${code}`);
  try { await loadWidget(); await setCombo(code); }
  catch { writeCookie(null); applyDirection('en'); throw new Error('Google Translate could not be reached. Check your connection or any ad or privacy blocker, then try again.'); }
  applyDirection(code);
}

/** On page load: if a language was chosen before and we are online, switch the widget back on. */
export async function restoreLanguage(): Promise<void> {
  const code = currentLanguage();
  if (code === 'en') return;
  if (!isOnline()) { applyDirection('en'); return; }
  try { await loadWidget(); await setCombo(code); applyDirection(code); } catch { writeCookie(null); applyDirection('en'); }
}
