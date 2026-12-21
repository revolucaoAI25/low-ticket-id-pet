import { doPet, isFemale } from '@/lib/pet';
import { sendUpsellUltimaEmail } from '@/lib/server/email';
import { db } from '@/lib/server/supabase';
import { marcar, paraEmailD1 } from '@/lib/server/upsell-recuperar';
import { json } from '@/lib/server/util';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Diário (vercel.json): e-mail de última chance do Plano para quem pagou o kit há 24–72 h e não comprou. Um por cliente. */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get('authorization') !== `Bearer ${segredo}`) return json({ error: 'unauthorized' }, 401);
  const lista = await paraEmailD1();
  const sb = db();
  let enviados = 0;
  for (const c of lista) {
    const { data } = await sb!.from('customers').select('access_token').eq('id', c.id).maybeSingle();
    if (!data?.access_token) continue;
    if (await sendUpsellUltimaEmail(c.email, data.access_token, doPet(c.pet), isFemale(c.pet))) {
      await marcar(c.id, 'UpsellEmailD1');
      enviados++;
    }
  }
  console.log('upsell-d1', { candidatos: lista.length, enviados });
  return json({ ok: true, candidatos: lista.length, enviados });
}
