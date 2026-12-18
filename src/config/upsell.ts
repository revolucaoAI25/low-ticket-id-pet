/**
 * Funil pós-compra NOVO (upsell). A página de obrigado atual (/pet-liberado-5h2w) não muda:
 * este funil só passa a valer quando a Kiwify apontar o "obrigado" do kit para `paths.aviso`.
 *
 * Kit pago → aviso (VSL + Plano R$ 47)
 *   ├─ comprou  → economia (Calculadora R$ 27) → obrigado atual (confirmar dados e receber o kit)
 *   └─ recusou  → especial (mesmo Plano por R$ 17)
 *                  ├─ comprou → economia → obrigado atual
 *                  └─ recusou → obrigado atual
 *
 * `html`: cole aqui o código do botão de upsell de 1 clique que a Kiwify gera para cada oferta
 * (script + botão). Enquanto estiver vazio, a página mostra um aviso no lugar do botão.
 */
export const UPSELL = {
  paths: {
    aviso: '/pet-aviso-8q3m',
    especial: '/pet-oferta-especial-3k7d',
    economia: '/pet-economia-6t2p',
    /** Página de obrigado atual: confere o pagamento e leva para confirmar os dados. */
    fim: '/pet-liberado-5h2w',
  },
  video: { src: '/video/vsl-plano-longevidade.mp4', poster: '/video/vsl-plano-longevidade.jpg', offerAt: 143 },
  plano: { name: 'Plano Alimentar Longevidade', price: 47, anchor: 97, html: '' },
  especial: { name: 'Plano Alimentar Longevidade (condição especial)', price: 17, anchor: 97, html: '' },
  economia: { name: 'Calculadora Economia Pet', price: 27, anchor: 67, html: '' },
} as const;
