import type { Metadata } from 'next';
import { Especial } from './Especial';

export const metadata: Metadata = { title: 'Condição especial · Clube do Focinho', robots: { index: false } };

export default function EspecialPage() {
  return <Especial />;
}
