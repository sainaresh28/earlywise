/** Public contact addresses. Set VITE_CONTACT_EMAIL / VITE_PRIVACY_EMAIL at build time; the fallbacks are placeholders to replace before launch. */
export const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || 'contact@medskdlabs.life';
export const PRIVACY_EMAIL = (import.meta.env.VITE_PRIVACY_EMAIL as string | undefined)?.trim() || CONTACT_EMAIL;
export const REPLY_WITHIN = '2 working days';
