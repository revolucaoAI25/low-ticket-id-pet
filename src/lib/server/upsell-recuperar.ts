import 'server-only';
import { UPSELL } from '@/config/upsell';
import { normalizePet, type PetData } from '@/lib/pet';
import { db } from '@/lib/server/supabase';

const PLANO = 'plano-longevidade';

export interface UpsellCliente {
  id: string;
  email: string;
  name: string;
  pet: PetData;
  /** Comprou o Plano. */
  comprou: boolean;
  /** Já viu o upsell (metade do vídeo, oferta, recusa) ou já passou pela tela antes do formulário. */
  viu: boolean;
  /** Já preencheu os dados do pet. */
  preencheu: boolean;
  /** O Plano é para cão ou gato. */
  serve: boolean;
}

/** Marca de cada cliente no funnel_events (sem mudar o banco). */
const chave = (id: string) => `c:${id}`;

export async function clientePorToken(token: string): Promise<UpsellCliente | null> {
  const sb = db();
  if (!sb || !token) return null;
  const { data: c } = await sb
    .from('customers')
    .select('id, email, name, paid_at, refunded_at, bumps, session_id, pets(data, submitted_at)')
    .eq('access_token', token)
    .maybeSingle();
  if (!c || !c.paid_at || c.refunded_at) return null;
  return montar(c);
}

type Row = { id: string; email: string | null; name: string | null; bumps: string[] | null; session_id: string | null; pets: { data: unknown; submitted_at: string | null }[] | null };

async function montar(c: Row): Promise<UpsellCliente> {
  const sb = db()!;
  const pet = normalizePet(c.pets?.[0]?.data ?? {});
  const sessoes = [chave(c.id), c.session_id].filter(Boolean) as string[];
  const { data: ev } = await sb.from('funnel_events').select('event').in('session_id', sessoes).in('event', UPSELL.recuperar.vistos).limit(1);
  return {
    id: c.id,
    email: c.email ?? '',
    name: c.name ?? '',
    pet,
    comprou: (c.bumps ?? []).includes(PLANO),
    viu: !!ev?.length,
    preencheu: !!c.pets?.some((p) => p.submitted_at),
    serve: !pet.species || pet.species === 'cachorro' || pet.species === 'gato',
  };
}

export async function marcar(id: string, event: string) {
  const sb = db();
  if (!sb) return;
  await sb.from('funnel_events').insert({ session_id: chave(id), event, meta: { customer_id: id }, path: 'servidor' });
}

/** Link do checkout normal com e-mail e nome já preenchidos. */
export function checkoutLink(base: string, c: Pick<UpsellCliente, 'email' | 'name'>) {
  const u = new URL(base);
  if (c.email) u.searchParams.set('email', c.email);
  if (c.name) u.searchParams.set('name', c.name);
  return u.toString();
}

/** Clientes para o e-mail do dia seguinte: kit pago há 24–72 h, sem o Plano e sem e-mail enviado. */
export async function paraEmailD1(): Promise<UpsellCliente[]> {
  const sb = db();
  if (!sb) return [];
  const agora = Date.now();
  const { data } = await sb
    .from('customers')
    .select('id, email, name, bumps, session_id, pets(data, submitted_at)')
    .not('paid_at', 'is', null)
    .is('refunded_at', null)
    .lte('paid_at', new Date(agora - 24 * 3600e3).toISOString())
    .gte('paid_at', new Date(agora - 72 * 3600e3).toISOString())
    .limit(500);
  const rows = (data ?? []) as Row[];
  if (!rows.length) return [];
  const { data: env } = await sb.from('funnel_events').select('session_id').eq('event', 'UpsellEmailD1').in('session_id', rows.map((r) => chave(r.id)));
  const ja = new Set((env ?? []).map((e) => e.session_id));
  const out: UpsellCliente[] = [];
  for (const r of rows) {
    if (ja.has(chave(r.id)) || !r.email || (r.bumps ?? []).includes(PLANO)) continue;
    const c = await montar(r);
    if (c.serve) out.push(c);
  }
  return out;
}
