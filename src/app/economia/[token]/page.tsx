import type { Metadata } from 'next';
import { Indisponivel } from '@/components/produto/Base';
import { Calculadora } from '@/components/produto/Calculadora';
import { loadProduto } from '@/lib/server/produto';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Calculadora Economia Pet · Clube do Focinho', robots: { index: false, follow: false } };

export default async function EconomiaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await loadProduto(token, 'economia-pet');
  if (!r.ok) return <Indisponivel motivo={r.motivo} />;
  return <Calculadora token={token} pets={r.pets} />;
}
