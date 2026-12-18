import type { Metadata } from 'next';
import { Economia } from './Economia';

export const metadata: Metadata = { title: 'Última oferta · Clube do Focinho', robots: { index: false } };

export default function EconomiaPage() {
  return <Economia />;
}
