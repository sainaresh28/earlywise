import { Hero3D } from '@/components/Hero3D';

export type ArtKind = 'problem' | 'how' | 'features' | 'evidence' | 'governance' | 'alignment' | 'about' | 'docs';

/** Header art for the plain-layout pages (Alignment, About, Documentation): a premium soft-3D scene that matches the page's idea. */
export function PageArt({ kind }: { kind: ArtKind }) {
  return <Hero3D kind={kind} />;
}
