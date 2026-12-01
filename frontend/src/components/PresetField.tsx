import { useId, useRef } from 'react';
import { PRESETS, type PresetKey } from '@/lib/presets';

const base = 'w-full rounded-xl border border-line bg-mist p-3.5 text-sm outline-none focus:bg-white focus:border-blue focus:ring-2 focus:ring-blue/20';
const OWN = '__own__';

/**
 * A text field with suggested answers. The person can pick a suggestion (and keep editing it), or choose "Type my own".
 * The field itself is always a normal editable input, so a preset never limits what can be written.
 */
export function PresetField({ value, onChange, presets, multiline = false, rows = 2, placeholder, label, className = '', maxLength, ownLabel = 'Type my own answer' }: {
  value: string; onChange: (v: string) => void; presets: PresetKey | readonly string[]; multiline?: boolean; rows?: number; placeholder?: string; label?: string; className?: string; maxLength?: number; ownLabel?: string;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const list: readonly string[] = typeof presets === 'string' ? PRESETS[presets] : presets;
  const selected = list.includes(value) ? value : value.trim() ? OWN : '';
  const pick = (v: string) => {
    if (v === OWN) { onChange(''); window.setTimeout(() => ref.current?.focus(), 0); return; }
    onChange(v);
    window.setTimeout(() => { const el = ref.current; if (el) { el.focus(); const n = v.length; el.setSelectionRange?.(n, n); } }, 0);
  };
  return (
    <div className={className}>
      <label htmlFor={`${id}-s`} className="sr-only">{label ? `${label}: suggested answers` : 'Suggested answers'}</label>
      <select id={`${id}-s`} value={selected} onChange={(e) => pick(e.target.value)} className="w-full rounded-xl border border-line bg-white p-2.5 text-xs font-semibold text-deep outline-none focus:border-blue focus:ring-2 focus:ring-blue/20">
        <option value="">Choose a suggested answer…</option>
        {list.map((p) => <option key={p} value={p}>{p.length > 90 ? `${p.slice(0, 88)}…` : p}</option>)}
        <option value={OWN}>{selected === OWN ? 'Custom or edited answer (type below)' : `✎ ${ownLabel}`}</option>
      </select>
      {multiline
        ? <textarea ref={ref as never} rows={rows} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className={`${base} mt-2`} />
        : <input ref={ref as never} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} className={`${base} mt-2`} />}
    </div>
  );
}

/** A list of short answers (allergies, conditions...). Tap suggestions to add or remove them, or add your own. */
export function ChipPicker({ value, onChange, presets, label, ownPlaceholder = 'Add your own, then press Enter' }: { value: string[]; onChange: (v: string[]) => void; presets: PresetKey | readonly string[]; label: string; ownPlaceholder?: string }) {
  const list: readonly string[] = typeof presets === 'string' ? PRESETS[presets] : presets;
  const id = useId();
  const toggle = (p: string) => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p]);
  const custom = value.filter((v) => !list.includes(v));
  const add = (raw: string) => { const t = raw.trim().slice(0, 80); if (t && !value.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...value, t]); };
  return (
    <fieldset>
      <legend className="text-xs font-semibold text-muted">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {list.map((p) => <button type="button" key={p} aria-pressed={value.includes(p)} onClick={() => toggle(p)} className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${value.includes(p) ? 'border-blue bg-lavender text-deep' : 'border-line bg-white text-muted hover:border-blue'}`}>{p}</button>)}
        {custom.map((p) => <button type="button" key={p} onClick={() => toggle(p)} aria-label={`Remove ${p}`} className="rounded-md border border-blue bg-yellow px-3 py-1.5 text-xs font-semibold text-ink">{p} ✕</button>)}
      </div>
      <label htmlFor={id} className="sr-only">{label}: add your own</label>
      <input id={id} className={`${base} mt-3`} placeholder={ownPlaceholder} maxLength={80} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(e.currentTarget.value); e.currentTarget.value = ''; } }} onBlur={(e) => { add(e.currentTarget.value); e.currentTarget.value = ''; }} />
    </fieldset>
  );
}
