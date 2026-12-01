import { Link } from 'react-router-dom';

/** EARLYWISE brand mark (the cross and check). */
export function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return <img src="/logo.png" alt="" width={size} height={size} decoding="async" draggable={false} className={`shrink-0 select-none object-contain ${className}`} style={{ width: size, height: size }} />;
}

/** The EARLYWISE wordmark with its "Care Reliability" line. `light` is the white and orange version for dark backgrounds. */
export function Wordmark({ height = 30, light = false, className = '' }: { height?: number; light?: boolean; className?: string }) {
  return <img src={light ? '/wordmark-light.png' : '/wordmark-dark.png'} alt="EARLYWISE, Care Reliability" translate="no" draggable={false} decoding="async" className={`notranslate shrink-0 select-none ${className}`} style={{ height, width: 'auto' }} />;
}

/** Every place that shows the brand uses this one component. */
export function Logo({ to = '/', size = 36, wordmark = true, light = false, className = '' }: { to?: string | null; size?: number; wordmark?: boolean; byline?: boolean; light?: boolean; className?: string }) {
  const inner = (
    <>
      {light ? <span className="flex shrink-0 items-center justify-center rounded-lg bg-white" style={{ width: size + 4, height: size + 4 }}><LogoMark size={size - 4} /></span> : <LogoMark size={size} />}
      {wordmark && <Wordmark light={light} height={Math.round(size * 0.9)} />}
    </>
  );
  const cls = `inline-flex items-center gap-2.5 ${className}`;
  return to ? <Link to={to} aria-label="EARLYWISE home" className={cls}>{inner}</Link> : <span className={cls}>{inner}</span>;
}
