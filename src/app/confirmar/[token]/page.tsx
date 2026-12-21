import type { Metadata } from 'next';
import { OfertaPlano } from '@/components/upsell/OfertaPlano';
import { UPSELL } from '@/config/upsell';
import { getSettings } from '@/lib/server/settings';
import { checkoutLink, clientePorToken, marcar } from '@/lib/server/upsell-recuperar';
import { Confirmar } from './Confirmar';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Confirme os dados do kit · Clube do Focinho', robots: { index: false, follow: false } };

export default async function ConfirmarPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token } = await params;
  const sp = await searchParams;
  // Quem não viu o upsell na hora (ex.: Pix) vê o aviso uma vez antes do formulário.
  // ?direto=1 (link copiado no painel ou "pular") vai sempre direto para os dados.
  if (!sp.direto) {
    const c = await clientePorToken(token).catch(() => null);
    if (c && c.serve && !c.comprou && !c.viu && !c.preencheu) {
      await marcar(c.id, 'UpsellGateMostrado').catch(() => undefined);
      const r = UPSELL.recuperar.completar;
      return <OfertaPlano variant="completar" pet={c.pet} checkout={checkoutLink(r.checkout, c)} price={r.price} anchor={r.anchor} skipHref={`/confirmar/${token}?direto=1`} />;
    }
  }
  return <Confirmar token={token} settings={await getSettings()} />;
}
