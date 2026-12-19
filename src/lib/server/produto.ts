import 'server-only';
import type { PetData } from '@/lib/pet';
import { db } from './supabase';

export type ProdutoPet = { id: string; data: PetData };
export type ProdutoLoad =
  | { ok: true; pets: ProdutoPet[]; outros: string[] }
  | { ok: false; motivo: 'offline' | 'nao-encontrado' | 'nao-comprado' | 'reembolsado' };

/** Abre um produto online (Plano / Calculadora) pelo token de acesso do cliente. */
export async function loadProduto(token: string, bumpId: string): Promise<ProdutoLoad> {
  const sb = db();
  if (!sb) return { ok: false, motivo: 'offline' };
  if (typeof token !== 'string' || token.length < 16) return { ok: false, motivo: 'nao-encontrado' };
  const { data: c } = await sb.from('customers').select('id, bumps, refunded_at').eq('access_token', token).maybeSingle();
  if (!c) return { ok: false, motivo: 'nao-encontrado' };
  const bumps: string[] = c.bumps ?? [];
  if (!bumps.includes(bumpId)) return { ok: false, motivo: 'nao-comprado' };
  const { data: pets } = await sb.from('pets').select('id, data').eq('customer_id', c.id).order('created_at');
  return { ok: true, pets: ((pets as ProdutoPet[]) ?? []).map((p) => ({ id: p.id, data: p.data ?? {} })), outros: bumps };
}
