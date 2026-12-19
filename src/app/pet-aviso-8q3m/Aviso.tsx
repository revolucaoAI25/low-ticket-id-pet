'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Logo } from '@/components/ui';
import { KiwifyEmbed } from '@/components/upsell/KiwifyEmbed';
import { Check, Decline, KitLiberado, Price, Steps, irPara } from '@/components/upsell/parts';
import { UPSELL } from '@/config/upsell';
import { doPet, g, oPet } from '@/lib/pet';
import { useHydrated, useQuiz } from '@/lib/quiz-store';
import { track } from '@/lib/tracking';

const SEEN = 'cdf:upsell:oferta';

export function Aviso() {
  const hydrated = useHydrated();
  const s = useQuiz();
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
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

  // Tenta começar com som. O navegador só deixa se a pessoa já interagiu com o site;
  // se bloquear, o vídeo roda sem som e aparece o "Toque para ativar o som".
  useEffect(() => {
    const v = video.current;
    if (!hydrated || !fits || !v) return;
    v.muted = false;
    v.play()
      .then(() => setMuted(false))
      .catch(() => {
        v.muted = true;
        setMuted(true);
        v.play().catch(() => setPaused(true));
      });
  }, [hydrated, fits]);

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
    setPaused(false);
    v.play().catch(() => undefined);
    track('UpsellSomLigado', {}, { pixel: false });
  };

  const togglePlay = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => undefined);
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  if (!hydrated || !fits) return <div className="min-h-dvh" />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center px-4 pb-12 pt-4">
      <Logo size={84} priority />
      <div className="mt-3 w-full">
        <Steps at={2} />
      </div>

      <KitLiberado pet={s.pet} className="mt-4">
        Pagamento aprovado. Os documentos {doPet(s.pet)} já estão prontos e guardados: você baixa tudo logo depois deste vídeo.
      </KitLiberado>

      <div className="mt-3 w-full overflow-hidden rounded-2xl bg-[#d8342c] text-center text-white shadow-card">
        <p className="flex items-center justify-center gap-2 bg-black/15 px-3 py-1.5 text-[12.5px] font-extrabold uppercase tracking-[0.16em]">
          <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden>
            <path d="M12 3 2 21h20L12 3z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M12 10v5M12 18v.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          Aviso importante antes de baixar
        </p>
        <div className="px-4 pb-4 pt-2.5">
          <h1 className="font-display text-[23px] font-semibold leading-[1.15]">Preste atenção: isso é sobre a saúde {doPet(s.pet)}</h1>
          <p className="mt-1.5 text-[14.5px] font-bold leading-snug text-white/90">
            Um erro comum na alimentação pode estar tirando anos da vida {g(s.pet, 'dele', 'dela')}. Assista até o fim: leva poucos minutos.
          </p>
        </div>
      </div>

      <div className="relative mt-4 w-full overflow-hidden rounded-2xl bg-black shadow-card" style={{ aspectRatio: '4 / 5' }}>
        <video
          ref={video}
          className="h-full w-full object-cover"
          src={UPSELL.video.src}
          poster={UPSELL.video.poster}
          playsInline
          preload="auto"
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            // Barra "rápida": anda depressa no começo e desacelera depois.
            if (v.duration) setProgress(1 - Math.pow(1 - v.currentTime / v.duration, 2.4));
            if (v.currentTime >= UPSELL.video.offerAt) reveal();
          }}
          onEnded={reveal}
          onClick={() => (muted ? unmute() : togglePlay())}
        />
        {muted && (
          <button type="button" onClick={unmute} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/35">
            <span className="flex items-center gap-2 rounded-full bg-white px-6 py-3.5 font-display text-lg font-semibold text-cacau shadow-card">
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                <path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Toque para ativar o som
            </span>
            <span className="text-[13px] font-bold text-white/85">O vídeo começa do início</span>
          </button>
        )}
        {!muted && paused && (
          <button type="button" onClick={togglePlay} aria-label="Continuar" className="absolute inset-0 flex items-center justify-center bg-black/30">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/95 shadow-card">
              <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden>
                <path d="M8 5v14l11-7z" fill="#49382f" />
              </svg>
            </span>
          </button>
        )}
        <div className="absolute inset-x-0 bottom-0 h-2 bg-white/20">
          <div className="h-full bg-mel transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      {!offer && (
        <button
          type="button"
          onClick={() => {
            track('UpsellPulou', {}, { pixel: false });
            irPara(UPSELL.paths.especial);
          }}
          className="mt-5 px-3 py-2 text-[15px] font-bold text-cacau/60 underline underline-offset-4"
        >
          Pular o aviso e continuar
        </button>
      )}

      {offer && (
        <div ref={offerRef} className="anim-fade-up card mt-6 w-full overflow-hidden">
          <div className="bg-roxo-escuro px-5 py-4 text-center text-white">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-mel">Oferta única · só nesta página</p>
            <h2 className="mt-1 font-display text-[24px] font-semibold leading-tight">Plano Alimentar Longevidade feito para {oPet(s.pet)}</h2>
          </div>
          <div className="p-5">
            <div className="mx-auto w-[62%]">
              <Image src="/upsell/capa-plano.png" alt="Capa do Plano Alimentar Longevidade" width={600} height={848} className="h-auto w-full rounded-lg shadow-card" />
            </div>
            <ul className="mt-5 text-[16px]">
              <Check>A porção exata por dia, calculada pelo peso, idade e corpo {doPet(s.pet)}</Check>
              <Check>Lista do que nunca pode ir no pote, pronta para colar na geladeira</Check>
              <Check>Como ler o rótulo de qualquer ração em 30 segundos</Check>
              <Check>Receitas caseiras com as quantidades já calculadas e base científica</Check>
              <Check>Petiscos naturais com o limite certo por dia</Check>
              <Check>Plano de 30 dias com checklist, para virar hábito</Check>
            </ul>
            <div className="mt-5 rounded-2xl bg-areia/70 p-4">
              <Price anchor={UPSELL.plano.anchor} price={UPSELL.plano.price} note="Pagamento único · acesso para sempre" />
            </div>
            <div className="mt-5">
              <KiwifyEmbed
                html={UPSELL.plano.html}
                label="Plano R$ 47"
                accept={`Sim! Quero o plano ${doPet(s.pet)}`}
                decline="Não, obrigado. Vou continuar sem o plano."
                onAccept={() => track('UpsellAceitou', { oferta: 'plano' }, { pixel: false })}
                onDecline={() => track('UpsellRecusou', {}, { pixel: false })}
              />
            </div>
            <p className="mt-3 text-center text-[13px] font-bold text-cacau/55">Sem digitar seus dados de novo. O acesso chega no seu e-mail.</p>
            {!UPSELL.plano.html && (
              <Decline href={UPSELL.paths.especial} onClick={() => track('UpsellRecusou', {}, { pixel: false })}>
                Não, obrigado. Vou continuar sem o plano.
              </Decline>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
