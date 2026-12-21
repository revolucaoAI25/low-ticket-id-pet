import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { OfertaPlano } from '@/components/upsell/OfertaPlano';
import { UPSELL } from '@/config/upsell';
import { checkoutLink, clientePorToken } from '@/lib/server/upsell-recuperar';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Aviso importante · Clube do Focinho', robots: { index: false, follow: false } };

/** Página do e-mail do dia seguinte: Plano por R$ 9,90 no checkout normal. */
export default async function UltimaChance({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await clientePorToken(token).catch(() => null);
  if (!c || c.comprou) redirect(`/confirmar/${token}?direto=1`);
  const r = UPSELL.recuperar.ultima;
  return <OfertaPlano variant="ultima" pet={c.pet} checkout={checkoutLink(r.checkout, c)} price={r.price} anchor={r.anchor} skipHref={`/confirmar/${token}?direto=1`} />;
}
