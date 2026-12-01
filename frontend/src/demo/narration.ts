import type { Step } from './steps';

/** Say it the way a person would: spell out acronyms, split product words and pause between ideas. */
const SAY: [RegExp, string][] = [
  [/EARLYWISE/g, 'Early wise'], [/\bDr\.\s/g, 'Doctor '], [/\bCSV\b/g, 'C S V'], [/\bML\b/g, 'M L'], [/\bSLA\b/g, 'S L A'], [/\bFHIR\b/g, 'fire'], [/\bPDF\b/g, 'P D F'], [/\bAI\b/g, 'A I'],
  [/teach-back/gi, 'teach back'], [/Teach-back/g, 'Teach back'], [/tele-consult/gi, 'tele consult'], [/patient-centred/gi, 'patient centred'], [/hash-chained/gi, 'hash chained'], [/e\.g\./g, 'for example'], [/\bvs\.?\b/g, 'versus'],
  [/(\d+)h\b/g, '$1 hours'], [/(\d+)%/g, '$1 percent'], [/\u2019/g, "'"], [/\s*·\s*/g, ', '], [/\s+—\s+/g, ', '], [/…/g, '.'],
];
export const speakable = (s: string): string => SAY.reduce((t, [re, to]) => t.replace(re, to), s).replace(/\s+/g, ' ').trim();
/** The words spoken for one step. The browser voice and the recorded files use exactly the same text. */
export const narration = (st: Pick<Step, 'title' | 'body' | 'chip'>): string => speakable([st.chip?.replace(/…$/, ''), st.title.replace(/[.?!]$/, ''), st.body].filter(Boolean).map((p, i, a) => (i < a.length - 1 && !/[.?!]$/.test(p!) ? `${p}.` : p)).join(' '));
const fnv = (t: string): string => { let h = 0x811c9dc5; for (let k = 0; k < t.length; k++) { h ^= t.charCodeAt(k); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
/** A recording is named after its words, so adding, moving or editing steps only ever re-records the lines that changed. */
export const audioUrl = (st: Pick<Step, 'title' | 'body' | 'chip'>): string => `/voiceover/v-${fnv(narration(st))}.mp3`;
