/**
 * Funil pós-compra NOVO (upsell). A página de obrigado atual (/pet-liberado-5h2w) não muda:
 * este funil só passa a valer quando a Kiwify apontar o "obrigado" do kit para `paths.aviso`.
 *
 * Kit pago → aviso (VSL + Plano R$ 17)
 *   ├─ comprou  → economia (Calculadora R$ 27) → obrigado atual (confirmar dados e receber o kit)
 *   └─ recusou  → especial (mesmo Plano por R$ 9,90)
 *                  ├─ comprou → economia → obrigado atual
 *                  └─ recusou → obrigado atual
 *
 * `html`: código do botão de upsell de 1 clique gerado na Kiwify (no produto do kit). As URLs de
 * "aceitar" e "recusar" ficam no próprio código; os textos dos botões são trocados na página.
 */
export const UPSELL = {
  paths: {
    aviso: '/pet-aviso-8q3m',
    especial: '/pet-oferta-especial-3k7d',
    economia: '/pet-economia-6t2p',
    /** Página de obrigado atual: confere o pagamento e leva para confirmar os dados. */
    fim: '/pet-liberado-5h2w',
  },
  /**
   * Recuperação (quem não viu o upsell na hora, ex.: pagou no Pix e só voltou pelo e-mail).
   * O botão de 1 clique só funciona logo depois da compra; aqui vai para o checkout normal do produto.
   * - completar: tela antes do formulário do link "completar o kit" (R$ 17), mostrada uma vez.
   * - ultima: página do e-mail do dia seguinte (R$ 9,90).
   */
  recuperar: {
    completar: { checkout: 'https://pay.kiwify.com.br/eaZDubR', price: 17, anchor: 97 },
    ultima: { checkout: 'https://pay.kiwify.com.br/1lei8D5', price: 9.9, anchor: 97, path: '/plano-ultima-chance' },
    /** Eventos que contam como "já viu o upsell" (metade do vídeo, oferta na tela, recusou, aceitou). */
    vistos: ['UpsellMetade', 'UpsellOfertaVisivel', 'UpsellRecusou', 'UpsellAceitou', 'UpsellGateMostrado'],
  },
  video: { src: '/video/vsl-plano-longevidade.mp4?v=17', poster: '/video/vsl-plano-longevidade.jpg', offerAt: 143 },
  plano: {
    name: 'Plano Alimentar Longevidade',
    price: 17,
    anchor: 97,
    html: `<div id="kiwify-upsell-eaZDubR" data-upsell-url="https://kit-id-pet-clube-do-focinho.vercel.app/pet-liberado-5h2w" data-downsell-url="https://kit-id-pet-clube-do-focinho.vercel.app/pet-oferta-especial-3k7d" style="--kiwify-upsell-accept-bg:#2F9E5B;--kiwify-upsell-accept-color:#FFFFFF"><button id="kiwify-upsell-trigger-eaZDubR">Sim, eu aceito essa oferta especial!</button><div id="kiwify-upsell-cancel-trigger-eaZDubR">Não, eu gostaria de recusar essa oferta</div></div><script src="https://snippets.kiwify.com/upsell-v2/upsell.min.js"></script>`,
  },
  especial: {
    name: 'Plano Alimentar Longevidade (condição especial)',
    price: 9.9,
    anchor: 97,
    html: `<div id="kiwify-upsell-1lei8D5" data-upsell-url="https://kit-id-pet-clube-do-focinho.vercel.app/pet-liberado-5h2w" data-downsell-url="https://kit-id-pet-clube-do-focinho.vercel.app/pet-liberado-5h2w" style="--kiwify-upsell-accept-bg:#2F9E5B;--kiwify-upsell-accept-color:#FFFFFF"><button id="kiwify-upsell-trigger-1lei8D5">Sim, eu aceito essa oferta especial!</button><div id="kiwify-upsell-cancel-trigger-1lei8D5">Não, eu gostaria de recusar essa oferta</div></div><script src="https://snippets.kiwify.com/upsell-v2/upsell.min.js"></script>`,
  },
  economia: {
    name: 'Calculadora Economia Pet',
    price: 27,
    anchor: 67,
    html: `<div id="kiwify-upsell-2tV6RHX" data-upsell-url="https://kit-id-pet-clube-do-focinho.vercel.app/pet-liberado-5h2w" data-downsell-url="https://kit-id-pet-clube-do-focinho.vercel.app/pet-liberado-5h2w" style="--kiwify-upsell-accept-bg:#2F9E5B;--kiwify-upsell-accept-color:#FFFFFF"><button id="kiwify-upsell-trigger-2tV6RHX">Sim, eu aceito essa oferta especial!</button><div id="kiwify-upsell-cancel-trigger-2tV6RHX">Não, eu gostaria de recusar essa oferta</div></div><script src="https://snippets.kiwify.com/upsell-v2/upsell.min.js"></script>`,
  },
} as const;
