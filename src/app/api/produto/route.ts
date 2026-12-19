import { db } from '@/lib/server/supabase';
import { json } from '@/lib/server/util';

export const runtime = 'nodejs';

const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : undefined);
const pick = <T extends string>(v: unknown, ok: readonly T[]) => (ok.includes(v as T) ? (v as T) : undefined);

/** Salva o perfil nutricional confirmado no Plano/Calculadora (vale em qualquer aparelho). */
export async function POST(req: Request) {
  const sb = db();
  if (!sb) return json({ error: 'offline' }, 503);
  const body = await req.json().catch(() => ({}));
  if (typeof body.token !== 'string' || body.token.length < 16 || typeof body.petId !== 'string') return json({ error: 'bad' }, 400);
  const { data: c } = await sb.from('customers').select('id, bumps').eq('access_token', body.token).maybeSingle();
  const bumps: string[] = c?.bumps ?? [];
  if (!c || !bumps.some((b) => b === 'plano-longevidade' || b === 'economia-pet')) return json({ error: 'forbidden' }, 403);
  const { data: pet } = await sb.from('pets').select('id, data').eq('id', body.petId).eq('customer_id', c.id).maybeSingle();
  if (!pet) return json({ error: 'pet' }, 404);
  const p = body.perfil ?? {};
  const nutri = {
    especie: pick(p.especie, ['cachorro', 'gato'] as const),
    peso: num(p.peso, 0.3, 120),
    idadeMeses: num(p.idadeMeses, 0, 360),
    castrado: typeof p.castrado === 'boolean' ? p.castrado : undefined,
    atividade: pick(p.atividade, ['baixa', 'normal', 'alta'] as const),
    corpo: pick(p.corpo, ['magro', 'ideal', 'acima', 'obeso'] as const),
    kcalKg: num(p.kcalKg, 1000, 6000),
    refeicoes: num(p.refeicoes, 1, 6),
    racoes: Array.isArray(body.racoes) ? body.racoes.slice(0, 4) : undefined,
  };
  const data = (pet.data ?? {}) as Record<string, unknown>;
  const extras = (data.extras ?? {}) as Record<string, unknown>;
  const prev = (extras.nutri ?? {}) as Record<string, unknown>;
  const merged = { ...prev, ...Object.fromEntries(Object.entries(nutri).filter(([, v]) => v !== undefined)) };
  await sb.from('pets').update({ data: { ...data, extras: { ...extras, nutri: merged } } }).eq('id', pet.id);
  return json({ ok: true });
}
