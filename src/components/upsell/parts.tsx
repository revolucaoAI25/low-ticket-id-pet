'use client';

import type { ReactNode } from 'react';
import { formatBRL } from '@/components/ui';

export function Check({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-1.5">
      <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-verde text-white">
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
          <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="font-semibold leading-snug">{children}</span>
    </li>
  );
}

export function Price({ anchor, price, note }: { anchor: number; price: number; note?: string }) {
  return (
    <div className="text-center">
      <p className="text-sm font-extrabold uppercase tracking-[0.14em] text-cacau/50">
        de <s className="decoration-[#d8342c] decoration-2">{formatBRL(anchor)}</s> por
      </p>
      <p className="h-display text-[54px] leading-none text-roxo">{formatBRL(price)}</p>
      {note && <p className="mt-1 text-sm font-bold text-cacau/60">{note}</p>}
    </div>
  );
}

export function Decline({ href, children, onClick }: { href: string; children: ReactNode; onClick?: () => void }) {
  return (
    <a href={href} onClick={onClick} className="mt-4 block w-full rounded-2xl border-2 border-linha bg-white px-4 py-3.5 text-center text-[16px] font-bold text-cacau/70">
      {children}
    </a>
  );
}

/** Faixa de etapas no topo: deixa claro que o kit já está garantido. */
export function Steps({ at }: { at: 1 | 2 | 3 }) {
  const items = ['Kit pronto', 'Aviso importante', 'Baixar o kit'];
  return (
    <ol className="flex w-full items-center justify-between gap-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-cacau/45">
      {items.map((t, i) => (
        <li key={t} className="flex flex-1 flex-col items-center gap-1">
          <span className={`h-1.5 w-full rounded-full ${i + 1 <= at ? 'bg-roxo' : 'bg-linha'}`} />
          <span className={i + 1 === at ? 'text-roxo' : ''}>{t}</span>
        </li>
      ))}
    </ol>
  );
}
