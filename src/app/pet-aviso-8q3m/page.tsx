import type { Metadata } from 'next';
import { Aviso } from './Aviso';

export const metadata: Metadata = { title: 'Aviso importante · Clube do Focinho', robots: { index: false } };

export default function AvisoPage() {
  return <Aviso />;
}
