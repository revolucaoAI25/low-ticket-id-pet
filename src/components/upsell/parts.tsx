'use client';

import type { ReactNode } from 'react';
import { formatBRL } from '@/components/ui';
import { doPet, type PetData } from '@/lib/pet';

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

/** Vai para outra página do funil mantendo os parâmetros que a Kiwify colocou na URL (o botão de 1 clique precisa deles). */
export function irPara(path: string) {
  window.location.href = `${path}${window.location.search}`;
}

export function Decline({ href, children, onClick }: { href: string; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        irPara(href);
      }}
      className="mx-auto mt-5 block px-3 py-2 text-center text-[15px] font-bold text-cacau/60 underline underline-offset-4"
    >
      {children}
    </button>
  );
}

/** Faixa verde de segurança: o kit já está pago e pronto (tira o medo de golpe no pós-compra). */
export function KitLiberado({ pet, children, className = '' }: { pet: PetData; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex w-full items-center gap-3 rounded-2xl border-2 border-verde/35 bg-verde/10 px-4 py-3 ${className}`}>
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-verde text-white">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
          <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <div>
        <p className="font-display text-[18px] font-semibold leading-tight text-verde">Seu kit está liberado!</p>
        {children ? <p className="mt-0.5 text-[14px] font-semibold leading-snug text-cacau/75">{children}</p> : <p className="mt-0.5 text-[14px] font-semibold leading-snug text-cacau/75">O kit {doPet(pet)} está pago, pronto e esperando por você.</p>}
      </div>
    </div>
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
