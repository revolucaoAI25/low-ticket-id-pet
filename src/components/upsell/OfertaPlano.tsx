'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Logo, formatBRL } from '@/components/ui';
import { Check, KitLiberado, Price } from '@/components/upsell/parts';
import { UPSELL } from '@/config/upsell';
import { doPet, g, oPet, type PetData } from '@/lib/pet';
import { track } from '@/lib/tracking';

/**
 * Oferta do Plano fora do pós-compra imediato (o botão de 1 clique não funciona aqui):
 * - completar: antes do formulário do link do e-mail, com "pular" visível desde o início;
 * - ultima: página do e-mail do dia seguinte, preço de última chance.
 */
export function OfertaPlano({ pet, checkout, price, anchor, variant, skipHref }: { pet: PetData; checkout: string; price: number; anchor: number; variant: 'completar' | 'ultima'; skipHref: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const half = useRef(false);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [offer, setOffer] = useState(variant === 'ultima');
  const ev = (e: string) => track(e, { origem: variant }, { pixel: false });

  useEffect(() => {
    ev(variant === 'ultima' ? 'UpsellUltimaChance' : 'UpsellCompletar');
    const v = video.current;
    if (!v) return;
    v.muted = false;
    v.play()
      .then(() => setMuted(false))
      .catch(() => {
        v.muted = true;
        setMuted(true);
        v.play().catch(() => setPaused(true));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reveal = () => {
    if (offer) return;
    setOffer(true);
    ev('UpsellOfertaVisivel');
  };
  const unmute = () => {
    const v = video.current;
    if (!v) return;
    v.currentTime = 0;
    v.muted = false;
    setMuted(false);
    setPaused(false);
    v.play().catch(() => undefined);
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
  const skip = (
    <a href={skipHref} onClick={() => ev('UpsellPulou')} className="text-[13.5px] font-bold text-cacau/55 underline underline-offset-2">
      {variant === 'completar' ? 'Pular e preencher meu kit agora' : 'Voltar para o meu kit'}
    </a>
  );

  return (
    <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center px-4 pb-12 pt-4">
      <Logo size={84} priority />

      {variant === 'completar' ? (
        <KitLiberado pet={pet} className="mt-4">
          Seu kit está pago e garantido. Antes de preencher os dados {doPet(pet)}, veja este aviso rápido.
        </KitLiberado>
      ) : (
        <p className="mt-4 rounded-full bg-[#d8342c] px-4 py-1.5 text-[12.5px] font-extrabold uppercase tracking-[0.14em] text-white">Última chance · condição especial</p>
      )}
      <div className="mt-2">{skip}</div>

      <div className="mt-3 w-full overflow-hidden rounded-2xl bg-[#d8342c] text-center text-white shadow-card">
        <p className="bg-black/15 px-3 py-1.5 text-[12.5px] font-extrabold uppercase tracking-[0.16em]">Aviso importante</p>
        <div className="px-4 pb-4 pt-2.5">
          <h1 className="font-display text-[23px] font-semibold leading-[1.15]">Preste atenção: isso é sobre a saúde {doPet(pet)}</h1>
          <p className="mt-1.5 text-[14.5px] font-bold leading-snug text-white/90">
            Um erro comum na alimentação pode estar tirando anos da vida {g(pet, 'dele', 'dela')}. {variant === 'ultima' ? 'Esta condição vale só por este link.' : 'Leva poucos minutos.'}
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
            if (v.duration) setProgress(1 - Math.pow(1 - v.currentTime / v.duration, 2.4));
            if (v.duration && v.currentTime >= v.duration / 2 && !half.current) {
              half.current = true;
              ev('UpsellMetade');
            }
            if (v.currentTime >= UPSELL.video.offerAt) reveal();
          }}
          onEnded={reveal}
          onClick={() => (muted ? unmute() : togglePlay())}
        />
        {muted && (
          <button type="button" onClick={unmute} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/35">
            <span className="rounded-full bg-white px-6 py-3.5 font-display text-lg font-semibold text-cacau shadow-card">Toque para ativar o som</span>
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

      {offer && (
        <div className="anim-fade-up card mt-6 w-full overflow-hidden">
          <div className="bg-roxo-escuro px-5 py-4 text-center text-white">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-mel">{variant === 'ultima' ? `Última chance · só ${formatBRL(price)}` : 'Oferta especial'}</p>
            <h2 className="mt-1 font-display text-[24px] font-semibold leading-tight">Plano Alimentar Longevidade feito para {oPet(pet)}</h2>
          </div>
          <div className="p-5">
            <div className="mx-auto w-[62%]">
              <Image src="/upsell/capa-plano.png" alt="Capa do Plano Alimentar Longevidade" width={600} height={848} className="h-auto w-full rounded-lg shadow-card" />
            </div>
            <ul className="mt-5 text-[16px]">
              <Check>A porção exata por dia, calculada pelo peso, idade e corpo {doPet(pet)}</Check>
              <Check>Lista do que nunca pode ir no pote, pronta para colar na geladeira</Check>
              <Check>Como ler o rótulo de qualquer ração em 30 segundos</Check>
              <Check>Receitas caseiras com as quantidades já calculadas e base científica</Check>
              <Check>Petiscos naturais com o limite certo por dia</Check>
              <Check>Plano de 30 dias com checklist, para virar hábito</Check>
            </ul>
            <div className="mt-5 rounded-2xl bg-areia/70 p-4">
              <Price anchor={anchor} price={price} note="Pagamento único · acesso para sempre" />
            </div>
            <a
              href={checkout}
              onClick={() => ev('UpsellAceitou')}
              className="mt-5 block w-full rounded-2xl bg-[#2F9E5B] px-5 py-4 text-center font-display text-[19px] font-semibold text-white shadow-card"
            >
              Sim! Quero o plano {doPet(pet)}
            </a>
            <p className="mt-3 text-center text-[13px] font-bold text-cacau/55">Pagamento seguro pela Kiwify. O acesso chega no seu e-mail.</p>
            <div className="mt-4 text-center">{skip}</div>
          </div>
        </div>
      )}
      {!offer && <div className="mt-5">{skip}</div>}
    </div>
  );
}
