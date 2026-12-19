'use client';

import Image from 'next/image';
import { useEffect } from 'react';
import { Logo } from '@/components/ui';
import { KiwifyEmbed } from '@/components/upsell/KiwifyEmbed';
import { Check, Decline, Price, Steps } from '@/components/upsell/parts';
import { UPSELL } from '@/config/upsell';
import { doPet, oPet } from '@/lib/pet';
import { useHydrated, useQuiz } from '@/lib/quiz-store';
import { track } from '@/lib/tracking';

/** Segundo upsell (depois de comprar o Plano, cheio ou especial): Calculadora Economia Pet. */
export function Economia() {
  const hydrated = useHydrated();
  const s = useQuiz();

  useEffect(() => {
    if (hydrated) track('UpsellEconomia', {}, { pixel: false });
  }, [hydrated]);

  if (!hydrated) return <div className="min-h-dvh" />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center px-4 pb-12 pt-4">
      <Logo size={84} priority />
      <div className="mt-3 w-full">
        <Steps at={2} />
      </div>

      <div className="mt-4 flex w-full items-center gap-3 rounded-2xl border-2 border-verde/35 bg-verde/10 px-4 py-3">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-verde text-white">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
            <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p className="text-[14.5px] font-bold leading-snug text-cacau/80">
          <b className="text-verde">Plano Alimentar confirmado!</b> O kit {doPet(s.pet)} continua liberado e esperando por você.
        </p>
      </div>

      <div className="anim-fade-up card mt-4 w-full overflow-hidden">
        <div className="bg-roxo-escuro px-5 pb-5 pt-4 text-center text-white">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-mel">Última oferta antes do kit</p>
          <h1 className="mt-1 font-display text-[26px] font-semibold leading-[1.1]">Pare de jogar dinheiro fora com a ração {doPet(s.pet)}</h1>
          <p className="mt-2 text-[15px] font-semibold leading-snug text-white/80">
            Comprando no saco errado e na loja errada, você pode pagar <b className="text-mel">quase o dobro</b> pela mesma comida, todo mês.
          </p>
        </div>

        <div className="p-5">
          <p className="text-center text-[12px] font-extrabold uppercase tracking-[0.14em] text-cacau/50">Exemplo de conta · mesma ração</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-2xl border-2 border-[#d8342c]/30 bg-[#d8342c]/5 p-3 text-center">
              <p className="text-[13px] font-extrabold text-cacau/70">Saco de 1 kg</p>
              <p className="mt-1 font-display text-[26px] font-semibold leading-none text-[#c0302a]">R$ 34,90</p>
              <p className="mt-1 text-[12.5px] font-bold text-cacau/55">o quilo</p>
            </div>
            <div className="rounded-2xl border-2 border-verde/35 bg-verde/10 p-3 text-center">
              <p className="text-[13px] font-extrabold text-cacau/70">Saco de 15 kg</p>
              <p className="mt-1 font-display text-[26px] font-semibold leading-none text-verde">R$ 19,33</p>
              <p className="mt-1 text-[12.5px] font-bold text-cacau/55">o quilo</p>
            </div>
          </div>
          <div className="mt-2 rounded-2xl bg-mel/25 px-4 py-3 text-center">
            <p className="text-[14px] font-bold leading-snug text-cacau/80">
              Para um pet que come 250 g por dia, essa diferença passa de <b className="text-cacau">R$ 1.400 por ano</b>.
            </p>
          </div>

          <p className="mt-5 text-[16px] font-semibold leading-relaxed text-cacau/85">
            A <b>Calculadora Economia Pet</b> faz essa conta com a porção certa {doPet(s.pet)} e os preços que você encontrar: mostra o custo real de cada
            ração por dia, por mês e por ano, e aponta qual compensa.
          </p>

          <div className="mt-4">
            <Image src="/upsell/calculadora.png" alt="Calculadora Economia Pet" width={700} height={760} className="mx-auto h-auto w-[90%] rounded-xl shadow-card" />
          </div>

          <ul className="mt-5 text-[15.5px]">
            <Check>Compara até 4 rações e mostra a mais barata de verdade, por dia de comida</Check>
            <Check>Diz o tamanho de saco certo para {oPet(s.pet)}, sem ração velha no fundo</Check>
            <Check>Onde comprar mais barato: compra programada, atacarejo e cupons</Check>
            <Check>Lembrete na agenda antes da ração acabar, para nunca comprar na correria</Check>
            <Check>Orçamento do mês e petiscos naturais que custam centavos</Check>
          </ul>

          <div className="mt-5 rounded-2xl bg-areia/70 p-4">
            <Price anchor={UPSELL.economia.anchor} price={UPSELL.economia.price} note="Se paga já na primeira compra de ração" />
          </div>
          <div className="mt-5">
            <KiwifyEmbed
              html={UPSELL.economia.html}
              label="Calculadora R$ 27"
              accept="Sim! Quero gastar menos com ração"
              decline="Não, obrigado. Ir para o meu kit."
              onAccept={() => track('UpsellAceitou', { oferta: 'economia' }, { pixel: false })}
              onDecline={() => track('UpsellEconomiaRecusou', {}, { pixel: false })}
            />
          </div>
          <p className="mt-3 text-center text-[13px] font-bold text-cacau/55">Sem digitar seus dados de novo. O acesso chega no seu e-mail.</p>
          {!UPSELL.economia.html && (
            <Decline href={UPSELL.paths.fim} onClick={() => track('UpsellEconomiaRecusou', {}, { pixel: false })}>
              Não, obrigado. Ir para o meu kit.
            </Decline>
          )}
        </div>
      </div>
    </div>
  );
}
