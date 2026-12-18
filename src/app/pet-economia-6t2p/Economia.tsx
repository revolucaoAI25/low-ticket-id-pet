'use client';

import Image from 'next/image';
import { useEffect } from 'react';
import { Logo } from '@/components/ui';
import { KiwifyEmbed } from '@/components/upsell/KiwifyEmbed';
import { Check, Decline, Price, Steps } from '@/components/upsell/parts';
import { UPSELL } from '@/config/upsell';
import { doPet, hasName, petName } from '@/lib/pet';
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
  const nome = hasName(s.pet) ? petName(s.pet) : 'seu pet';

  return (
    <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center px-4 pb-12 pt-5">
      <Logo size={96} priority />
      <div className="mt-4 w-full">
        <Steps at={2} />
      </div>

      <div className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-verde/10 px-4 py-3 text-[15px] font-bold text-verde">
        <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-verde text-white">✓</span>
        Plano Alimentar adicionado ao seu pedido.
      </div>

      <div className="anim-fade-up card mt-4 w-full overflow-hidden">
        <div className="bg-roxo-escuro px-5 py-5 text-center text-white">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-mel">Última coisa antes do kit</p>
          <h1 className="mt-1 font-display text-[25px] font-semibold leading-tight">
            Agora que {nome} vai comer certo, que tal gastar menos com isso todo mês?
          </h1>
        </div>
        <div className="p-5 text-[16px] font-semibold leading-relaxed text-cacau/85">
          <p>
            A mesma ração pode custar o dobro dependendo do tamanho do saco e de onde você compra. A <b>Calculadora Economia Pet</b> faz a conta por você e
            mostra, em reais, quanto custa de verdade cada dia de comida {doPet(s.pet)}.
          </p>

          <div className="mt-5">
            <Image src="/upsell/calculadora.png" alt="Calculadora Economia Pet" width={700} height={760} className="mx-auto h-auto w-[88%] rounded-xl shadow-card" />
          </div>

          <ul className="mt-5 text-[15.5px]">
            <Check>Custo real por dia de cada ração, com a porção certa {doPet(s.pet)}</Check>
            <Check>Qual tamanho de saco compensa e quando o maior sai mais caro</Check>
            <Check>Onde comprar mais barato: compra programada, atacarejo e cupons</Check>
            <Check>Orçamento do mês e alerta de quando repor, sem compra de última hora</Check>
            <Check>Petiscos caseiros que custam centavos no lugar dos industrializados</Check>
          </ul>

          <div className="mt-5 rounded-2xl bg-areia/70 p-4">
            <Price anchor={UPSELL.economia.anchor} price={UPSELL.economia.price} note="Ferramenta online · use quantas vezes quiser" />
          </div>
          <div className="mt-5">
            <KiwifyEmbed html={UPSELL.economia.html} label="Calculadora R$ 27" />
          </div>
          <p className="mt-3 text-center text-[13px] font-bold text-cacau/55">Entra no mesmo pedido, sem digitar seus dados de novo.</p>
          <Decline href={UPSELL.paths.fim} onClick={() => track('UpsellEconomiaRecusou', {}, { pixel: false })}>
            Não, obrigado. Ir para o meu kit.
          </Decline>
        </div>
      </div>
    </div>
  );
}
