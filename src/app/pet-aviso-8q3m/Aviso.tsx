'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Logo } from '@/components/ui';
import { KiwifyEmbed } from '@/components/upsell/KiwifyEmbed';
import { Check, Decline, Price, Steps } from '@/components/upsell/parts';
import { UPSELL } from '@/config/upsell';
import { doPet, oPet, petName } from '@/lib/pet';
import { useHydrated, useQuiz } from '@/lib/quiz-store';
import { track } from '@/lib/tracking';

const SEEN = 'cdf:upsell:oferta';

export function Aviso() {
  const hydrated = useHydrated();
  const s = useQuiz();
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [offer, setOffer] = useState(false);
  const offerRef = useRef<HTMLDivElement>(null);
  const species = s.pet.species;
  const fits = !species || species === 'cachorro' || species === 'gato';

  useEffect(() => {
    if (!hydrated) return;
    // Plano é para cães e gatos: outros pets seguem direto para o kit.
    if (!fits) {
      router.replace(UPSELL.paths.fim);
      return;
    }
    track('UpsellAviso', {}, { pixel: false });
    try {
      if (sessionStorage.getItem(SEEN)) setOffer(true);
    } catch {
      /* sem storage */
    }
  }, [hydrated, fits, router]);

  const reveal = () => {
    if (offer) return;
    setOffer(true);
    track('UpsellOfertaVisivel', {}, { pixel: false });
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      /* sem storage */
    }
  };

  const unmute = () => {
    const v = video.current;
    if (!v) return;
    v.currentTime = 0;
    v.muted = false;
    setMuted(false);
    v.play().catch(() => undefined);
    track('UpsellSomLigado', {}, { pixel: false });
  };

  if (!hydrated || !fits) return <div className="min-h-dvh" />;
  const nome = petName(s.pet);
  const temNome = nome !== 'seu pet';

  return (
    <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center px-4 pb-12 pt-5">
      <Logo size={96} priority />
      <div className="mt-4 w-full">
        <Steps at={2} />
      </div>

      <div className="mt-5 w-full rounded-2xl bg-[#d8342c] px-4 py-3 text-center text-white">
        <p className="text-[13px] font-extrabold uppercase tracking-[0.16em] opacity-90">Atenção · antes de liberar o kit</p>
        <h1 className="mt-1 font-display text-[22px] font-semibold leading-tight">
          Um aviso importante sobre a alimentação {doPet(s.pet)}
        </h1>
      </div>
      <p className="mt-3 text-center text-[15px] font-semibold text-cacau/70">Sua compra já está garantida. Assista até o final: leva menos de 3 minutos.</p>

      <div className="relative mt-4 w-full overflow-hidden rounded-2xl bg-black shadow-card" style={{ aspectRatio: '4 / 5' }}>
        <video
          ref={video}
          className="h-full w-full object-cover"
          src={UPSELL.video.src}
          poster={UPSELL.video.poster}
          autoPlay
          muted
          playsInline
          preload="auto"
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration) setProgress(v.currentTime / v.duration);
            if (!v.muted && v.currentTime >= UPSELL.video.offerAt) reveal();
          }}
          onEnded={reveal}
          onClick={() => (muted ? unmute() : undefined)}
        />
        {muted && (
          <button type="button" onClick={unmute} className="absolute inset-0 flex items-center justify-center bg-black/25">
            <span className="flex items-center gap-2 rounded-full bg-white/95 px-5 py-3 font-display text-lg font-semibold text-cacau shadow-card">
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                <path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Toque para ouvir
            </span>
          </button>
        )}
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/20">
          <div className="h-full bg-mel transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      {!offer && (
        <a
          href={UPSELL.paths.especial}
          onClick={() => track('UpsellPulou', {}, { pixel: false })}
          className="mt-4 self-end text-[13px] font-bold text-cacau/45 underline underline-offset-4"
        >
          Pular aviso
        </a>
      )}

      {offer && (
        <div ref={offerRef} className="anim-fade-up card mt-6 w-full overflow-hidden">
          <div className="bg-roxo-escuro px-5 py-4 text-center text-white">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-mel">Só nesta página</p>
            <h2 className="mt-1 font-display text-[24px] font-semibold leading-tight">
              Plano Alimentar Longevidade {temNome ? `para ${oPet(s.pet)}` : ''}
            </h2>
          </div>
          <div className="p-5">
            <div className="mx-auto w-[62%]">
              <Image src="/upsell/capa-plano.png" alt="Capa do Plano Alimentar Longevidade" width={600} height={848} className="h-auto w-full rounded-lg shadow-card" />
            </div>
            <ul className="mt-5 text-[16px]">
              <Check>Porção exata por dia, calculada pelo porte, peso e idade {doPet(s.pet)}</Check>
              <Check>Lista de alimentos proibidos, pronta para colar na geladeira</Check>
              <Check>Guia para ler o rótulo de qualquer ração em 30 segundos</Check>
              <Check>Receitas caseiras completas, com quantidades e base veterinária</Check>
              <Check>Petiscos naturais para trocar os industrializados</Check>
              <Check>Plano de 30 dias para ajustar a rotina sem sofrimento</Check>
            </ul>
            <div className="mt-5 rounded-2xl bg-areia/70 p-4">
              <Price anchor={UPSELL.plano.anchor} price={UPSELL.plano.price} note="Pagamento único · entra no mesmo pedido" />
            </div>
            <div className="mt-5">
              <KiwifyEmbed html={UPSELL.plano.html} label="Plano R$ 47" />
            </div>
            <p className="mt-3 text-center text-[13px] font-bold text-cacau/55">Sem digitar seus dados de novo. Chega junto com o kit.</p>
            <Decline href={UPSELL.paths.especial} onClick={() => track('UpsellRecusou', {}, { pixel: false })}>
              Não, obrigado. Prefiro continuar sem o plano.
            </Decline>
          </div>
        </div>
      )}
    </div>
  );
}
