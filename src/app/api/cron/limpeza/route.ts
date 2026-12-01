import { limpar } from '@/lib/server/limpeza';
import { json } from '@/lib/server/util';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Limpeza diária (Vercel Cron, ver vercel.json). A Vercel manda "Authorization: Bearer <CRON_SECRET>". */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) return json({ error: 'unauthorized' }, 401);
  try {
    const r = await limpar(true);
    const mb = (b: number) => `${(b / 1e6).toFixed(0)} MB`;
    const a = r.apagar;
    console.log('limpeza', {
      fotosLeads: mb(a.fotosLeadsAntigos.bytes),
      fotosSemUso: mb(a.fotosSemUso.bytes),
      kitsSemUso: mb(a.kitsSemUso.bytes),
      reembolsados: mb(a.reembolsados.bytes),
      eventos: r.tabelas.eventosAntigos,
      webhooks: r.tabelas.webhooksAntigos,
      erros: r.erros,
    });
    return json({ ok: !r.erros.length, apagar: r.apagar, tabelas: r.tabelas, erros: r.erros });
  } catch (e) {
    console.error('limpeza', (e as Error).message);
    return json({ error: (e as Error).message }, 500);
  }
}
