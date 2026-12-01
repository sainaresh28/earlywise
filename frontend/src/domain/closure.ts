import type { SyntheticCase } from './types';

/** A closed case counts as documented when it carries a signed closure or complete attached evidence. */
export const isDocumentedClosure = (c: SyntheticCase): boolean => c.stage === 'CLOSED' && (Boolean(c.closure) || (c.evidence.length > 0 && c.evidence.every((e) => e.attached)));
