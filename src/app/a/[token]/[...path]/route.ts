import { BUCKET_KITS } from '@/lib/server/supabase';
import { siteUrl } from '@/lib/site-url';

export const runtime = 'nodejs';

/**
 * Link de arquivo do kit nos e-mails: se o arquivo ainda está no Storage, abre ele; se já venceu
 * (a limpeza tira os kits depois de 24 horas), leva para a página do cliente, onde ele gera de novo.
 * Assim o cliente nunca cai na página de erro do Supabase ("Object not found").
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string; path: string[] }> }) {
  const { token, path } = await params;
  const t = String(token).replace(/[^a-zA-Z0-9_-]/g, '');
  const caminho = (path ?? []).map((p) => decodeURIComponent(p)).join('/');
  const pagina = `${siteUrl()}/confirmar/${t}?expirado=1`;
  if (!t || !caminho || caminho.includes('..') || !/^[a-zA-Z0-9._/-]+$/.test(caminho)) return Response.redirect(pagina, 302);
  const base = process.env.SUPABASE_URL?.replace(/\/$/, '');
  if (!base) return Response.redirect(pagina, 302);
  const url = `${base}/storage/v1/object/public/${BUCKET_KITS}/${caminho}`;
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    // PDF e ZIP vão como download (no Android caem em Downloads em vez de abrir uma aba); imagens abrem para ver.
    const nome = caminho.split('/').pop() ?? '';
    if (r.ok) return Response.redirect(/\.(pdf|zip)$/i.test(nome) ? `${url}?download=${encodeURIComponent(nome)}` : url, 302);
  } catch {
    /* sem resposta do Storage: manda para a página, que sempre funciona */
  }
  return Response.redirect(pagina, 302);
}
