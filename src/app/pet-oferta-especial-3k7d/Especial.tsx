'use client';

import Image from 'next/image';
import { useEffect } from 'react';
import { Logo } from '@/components/ui';
import { KiwifyEmbed } from '@/components/upsell/KiwifyEmbed';
import { Check, Decline, KitLiberado, Price, Steps } from '@/components/upsell/parts';
import { UPSELL } from '@/config/upsell';
import { doPet, g, oPet } from '@/lib/pet';
import { useHydrated, useQuiz } from '@/lib/quiz-store';
import { track } from '@/lib/tracking';

/** Downsell: o MESMO Plano, por R$ 9,90, como condição de boas-vindas de uma vez só. */
export function Especial() {
  const hydrated = useHydrated();
  const s = useQuiz();

  useEffect(() => {
    if (hydrated) track('UpsellEspecial', {}, { pixel: false });
  }, [hydrated]);

  if (!hydrated) return <div className="min-h-dvh" />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center px-4 pb-12 pt-5">
      <Logo size={96} priority />
      <div className="mt-4 w-full">
        <Steps at={2} />
      </div>

      <KitLiberado pet={s.pet} className="mt-4" />

      <div className="anim-fade-up card mt-4 w-full overflow-hidden">
        <div className="bg-roxo-escuro px-5 py-5 text-center text-white">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-mel">Espera · condição de boas-vindas</p>
          <h1 className="mt-1 font-display text-[25px] font-semibold leading-tight">
            Antes de seguir, uma condição que só aparece agora
          </h1>
        </div>
        <div className="p-5 text-[16px] font-semibold leading-relaxed text-cacau/85">
          <p>
            Você escolheu continuar sem o plano, e tudo bem. Mas a gente não quer que {oPet(s.pet)} fique sem saber quanto comer por dia e o que
            nunca pode ir no pote {g(s.pet, 'dele', 'dela')}.
          </p>
          <p className="mt-3">
            Por isso, para quem acabou de montar o kit, liberamos o <b>mesmo Plano Alimentar Longevidade completo</b> por um valor simbólico. Não é uma
            versão cortada: é o plano inteiro, uma única vez, nesta página.
          </p>

          <div className="mt-5 grid grid-cols-[38%_1fr] items-center gap-4">
            <Image src="/upsell/capa-plano.png" alt="Capa do Plano Alimentar Longevidade" width={600} height={848} className="h-auto w-full rounded-lg shadow-card" />
            <ul className="text-[15px]">
              <Check>Porção exata por dia</Check>
              <Check>Lista de proibidos</Check>
              <Check>Guia do rótulo</Check>
              <Check>Receitas caseiras</Check>
              <Check>Petiscos naturais</Check>
            </ul>
          </div>

          <div className="mt-5 rounded-2xl bg-areia/70 p-4">
            <Price anchor={UPSELL.especial.anchor} price={UPSELL.especial.price} note="Mesmo plano completo · pagamento único" />
          </div>
          <div className="mt-5">
            <KiwifyEmbed
              html={UPSELL.especial.html}
              label="Plano R$ 9,90"
              accept="Sim! Quero o plano completo por R$ 9,90"
              decline="Não, obrigado. Ir para o meu kit."
              onAccept={() => track('UpsellAceitou', { oferta: 'especial' }, { pixel: false })}
              onDecline={() => track('UpsellEspecialRecusou', {}, { pixel: false })}
            />
          </div>
          <p className="mt-3 text-center text-[13px] font-bold text-cacau/55">
            Entra no mesmo pedido e chega junto com o kit {doPet(s.pet)}. Se você sair, esta condição não volta.
          </p>
          {!UPSELL.especial.html && (
            <Decline href={UPSELL.paths.fim} onClick={() => track('UpsellEspecialRecusou', {}, { pixel: false })}>
              Não, obrigado. Ir para o meu kit.
            </Decline>
          )}
        </div>
      </div>
    </div>
  );
}
