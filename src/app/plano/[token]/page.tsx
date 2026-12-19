import type { Metadata } from 'next';
import { Indisponivel } from '@/components/produto/Base';
import { Plano } from '@/components/produto/Plano';
import { loadProduto } from '@/lib/server/produto';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Plano Alimentar Longevidade · Clube do Focinho', robots: { index: false, follow: false } };

export default async function PlanoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await loadProduto(token, 'plano-longevidade');
  if (!r.ok) return <Indisponivel motivo={r.motivo} />;
  return <Plano token={token} pets={r.pets} />;
}
