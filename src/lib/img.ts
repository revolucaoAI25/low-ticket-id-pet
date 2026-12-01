/**
 * Imagens do site guardadas no Supabase (enviadas pelo painel) passam pelo otimizador da Vercel:
 * o visitante recebe WebP/AVIF no tamanho certo, servido do cache da Vercel. Isso deixa a página mais leve
 * e o Supabase só entrega cada imagem uma vez, em vez de uma vez por visitante (cota de "egress").
 * `w` precisa ser um dos tamanhos do Next (16 a 384 ou 640, 750, 828, 1080, 1200, 1920).
 */
export function otimizada(url: string | undefined | null, w: number, q = 75): string {
  if (!url) return '';
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/site-assets\//.test(url)) return url;
  if (/\.(svg|gif)(\?|$)/i.test(url)) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=${q}`;
}
