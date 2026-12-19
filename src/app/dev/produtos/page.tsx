import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';
import { Calculadora } from '@/components/produto/Calculadora';
import { Plano } from '@/components/produto/Plano';
import type { PetItem } from '@/components/produto/Base';

/** Pré-visualização interna do Plano e da Calculadora com pets de exemplo (só em desenvolvimento). */
export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string; pet?: string }> }) {
  if (process.env.NODE_ENV === 'production' && process.env.DEV_PAGES !== '1') notFound();
  const q = await searchParams;
  const pets: PetItem[] =
    q.pet === 'gato'
      ? [{ id: 'dev-gato', data: { species: 'gato', name: 'Mia', sex: 'femea', breed: 'SRD (vira-lata)', date: '2021-03-10', extras: { weight: '5,2 kg' } } }]
      : [{ id: 'dev-cao', data: { species: 'cachorro', name: 'Thor', sex: 'macho', breed: 'Bulldog Francês', date: '2020-06-15', extras: { weight: '12,4 kg' } } }];
  return q.p === 'economia' ? <Calculadora token="dev" pets={pets} /> : <Plano token="dev" pets={pets} />;
}
