import 'server-only';
import { BUCKET_KITS, BUCKET_PHOTOS, db, fichaPath } from './supabase';

/**
 * Limpeza do armazenamento (Supabase Storage e tabelas de log).
 *
 * O que é apagado:
 * - Fotos de quem fez o quiz e NÃO pagou, depois de DIAS_LEAD dias (prazo do boleto incluído).
 *   O cadastro do pet continua; se a pessoa pagar depois, a página de confirmação pede a foto de novo.
 * - Fotos antigas que não são mais usadas (cada troca de foto gera um arquivo novo) e arquivos de kit
 *   que nenhum pet usa mais (kits gerados de novo, pets apagados). Só depois de 2 dias.
 * - Kits e fotos de compras reembolsadas ou com chargeback, depois de DIAS_REEMBOLSO dias.
 * - Eventos do funil com mais de 90 dias e logs de webhook com mais de 30 dias.
 *
 * Nunca é apagado: kit, ficha (QR Code) e fotos de quem pagou e não foi reembolsado, nem as imagens do site.
 */
export const DIAS_LEAD = 10;
export const DIAS_REEMBOLSO = 15;
const DIAS_ORFAO = 2;
const DIAS_EVENTOS = 90;
const DIAS_WEBHOOK = 30;

type Arq = { path: string; size: number; created: number };
type Pet = {
  id: string;
  slug: string;
  photo_url: string | null;
  data: Record<string, unknown> & { photo?: string; photos?: string[]; extras?: { photos?: string[] } };
  files: { url: string }[] | null;
  created_at: string;
  customers: { paid_at: string | null; refunded_at: string | null } | null;
};

export type Categoria = { arquivos: number; bytes: number };
export type Relatorio = {
  executado: boolean;
  buckets: Record<string, Categoria>;
  apagar: {
    fotosLeadsAntigos: Categoria;
    fotosSemUso: Categoria;
    kitsSemUso: Categoria;
    reembolsados: Categoria;
  };
  manter: { kitsPagos: Categoria; fotosPagas: Categoria; fotosLeadsRecentes: Categoria };
  tabelas: { eventosAntigos: number; webhooksAntigos: number };
  erros: string[];
};

const dia = 86_400_000;
const vazio = (): Categoria => ({ arquivos: 0, bytes: 0 });
const soma = (c: Categoria, a: Arq) => {
  c.arquivos++;
  c.bytes += a.size;
};

/** Lista todos os arquivos de um bucket (pastas de 1 nível: <petId>/arquivo, fichas/arquivo). */
async function listar(bucket: string): Promise<Arq[]> {
  const sb = db()!;
  const out: Arq[] = [];
  const pagina = async (prefixo: string) => {
    const itens: { name: string; id: string | null; metadata: { size?: number } | null; created_at: string | null }[] = [];
    for (let off = 0; ; off += 1000) {
      const { data, error } = await sb.storage.from(bucket).list(prefixo, { limit: 1000, offset: off, sortBy: { column: 'name', order: 'asc' } });
      if (error) throw new Error(`${bucket}/${prefixo}: ${error.message}`);
      itens.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    return itens;
  };
  for (const it of await pagina('')) {
    if (it.id === null) {
      for (const f of await pagina(it.name)) {
        if (f.id === null) continue;
        out.push({ path: `${it.name}/${f.name}`, size: f.metadata?.size ?? 0, created: f.created_at ? Date.parse(f.created_at) : 0 });
      }
    } else {
      out.push({ path: it.name, size: it.metadata?.size ?? 0, created: it.created_at ? Date.parse(it.created_at) : 0 });
    }
  }
  return out;
}

async function pets(): Promise<Map<string, Pet>> {
  const sb = db()!;
  const m = new Map<string, Pet>();
  for (let off = 0; ; off += 1000) {
    const { data, error } = await sb
      .from('pets')
      .select('id, slug, photo_url, data, files, created_at, customers(paid_at, refunded_at)')
      .order('created_at')
      .range(off, off + 999);
    if (error) throw new Error(`pets: ${error.message}`);
    for (const p of (data ?? []) as unknown as Pet[]) m.set(p.id, p);
    if (!data || data.length < 1000) break;
  }
  return m;
}

/** Caminho dentro do bucket a partir da URL pública. */
const caminho = (url: string | null | undefined, bucket: string) => {
  if (!url) return null;
  const i = url.indexOf(`/object/public/${bucket}/`);
  return i < 0 ? null : decodeURIComponent(url.slice(i + `/object/public/${bucket}/`.length).split('?')[0]);
};

const fotosDoPet = (p: Pet) => [p.photo_url, p.data?.photo, ...(p.data?.photos ?? []), ...(p.data?.extras?.photos ?? [])];

async function remover(bucket: string, paths: string[], erros: string[]) {
  const sb = db()!;
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await sb.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) erros.push(`${bucket}: ${error.message}`);
  }
}

export async function limpar(executar: boolean): Promise<Relatorio> {
  const sb = db();
  if (!sb) throw new Error('Supabase não configurado');
  const agora = Date.now();
  const r: Relatorio = {
    executado: executar,
    buckets: {},
    apagar: { fotosLeadsAntigos: vazio(), fotosSemUso: vazio(), kitsSemUso: vazio(), reembolsados: vazio() },
    manter: { kitsPagos: vazio(), fotosPagas: vazio(), fotosLeadsRecentes: vazio() },
    tabelas: { eventosAntigos: 0, webhooksAntigos: 0 },
    erros: [],
  };

  const [todos, fotos, kits] = await Promise.all([pets(), listar(BUCKET_PHOTOS), listar(BUCKET_KITS)]);
  r.buckets[BUCKET_PHOTOS] = { arquivos: fotos.length, bytes: fotos.reduce((s, a) => s + a.size, 0) };
  r.buckets[BUCKET_KITS] = { arquivos: kits.length, bytes: kits.reduce((s, a) => s + a.size, 0) };

  const fichas = new Map([...todos.values()].map((p) => [fichaPath(p.slug), p]));
  const situacao = (p: Pet | undefined) => {
    const c = p?.customers;
    if (!p) return 'sem-pet' as const;
    if (c?.refunded_at && agora - Date.parse(c.refunded_at) > DIAS_REEMBOLSO * dia) return 'reembolsado' as const;
    if (c?.paid_at) return 'pago' as const;
    return agora - Date.parse(p.created_at) > DIAS_LEAD * dia ? ('lead-antigo' as const) : ('lead-recente' as const);
  };

  // Fotos
  const apagarFotos: string[] = [];
  const petsSemFoto = new Set<string>();
  const usadas = new Set([...todos.values()].flatMap((p) => fotosDoPet(p).map((u) => caminho(u, BUCKET_PHOTOS)).filter(Boolean) as string[]));
  for (const a of fotos) {
    const p = todos.get(a.path.split('/')[0]);
    const s = situacao(p);
    const velho = agora - a.created > DIAS_ORFAO * dia;
    if (s === 'lead-antigo') {
      soma(r.apagar.fotosLeadsAntigos, a);
      apagarFotos.push(a.path);
      if (usadas.has(a.path)) petsSemFoto.add(p!.id);
    } else if (s === 'reembolsado') {
      soma(r.apagar.reembolsados, a);
      apagarFotos.push(a.path);
    } else if (!usadas.has(a.path) && velho) {
      soma(r.apagar.fotosSemUso, a);
      apagarFotos.push(a.path);
    } else if (s === 'lead-recente') soma(r.manter.fotosLeadsRecentes, a);
    else soma(r.manter.fotosPagas, a);
  }

  // Kits (arquivos gerados depois do pagamento + ficha do QR Code)
  const apagarKits: string[] = [];
  const kitsUsados = new Set([...todos.values()].flatMap((p) => (p.files ?? []).map((f) => caminho(f.url, BUCKET_KITS)).filter(Boolean) as string[]));
  for (const a of kits) {
    const p = a.path.startsWith('fichas/') ? fichas.get(a.path) : todos.get(a.path.split('/')[0]);
    const s = situacao(p);
    const velho = agora - a.created > DIAS_ORFAO * dia;
    if (s === 'reembolsado') {
      soma(r.apagar.reembolsados, a);
      apagarKits.push(a.path);
    } else if (!kitsUsados.has(a.path) && !a.path.startsWith('fichas/') && velho) {
      soma(r.apagar.kitsSemUso, a);
      apagarKits.push(a.path);
    } else if (s === 'sem-pet' && velho) {
      soma(r.apagar.kitsSemUso, a);
      apagarKits.push(a.path);
    } else soma(r.manter.kitsPagos, a);
  }

  const limiteEv = new Date(agora - DIAS_EVENTOS * dia).toISOString();
  const limiteWh = new Date(agora - DIAS_WEBHOOK * dia).toISOString();
  const [ev, wh] = await Promise.all([
    sb.from('funnel_events').select('id', { count: 'exact', head: true }).lt('created_at', limiteEv),
    sb.from('webhook_logs').select('id', { count: 'exact', head: true }).lt('created_at', limiteWh),
  ]);
  r.tabelas = { eventosAntigos: ev.count ?? 0, webhooksAntigos: wh.count ?? 0 };

  if (executar) {
    await remover(BUCKET_PHOTOS, apagarFotos, r.erros);
    await remover(BUCKET_KITS, apagarKits, r.erros);
    // O pet do lead antigo fica sem foto: se ele pagar depois, a página de confirmação pede a foto de novo.
    for (const id of petsSemFoto) {
      const p = todos.get(id)!;
      const { photo: _foto, ...resto } = p.data;
      void _foto;
      const data = { ...resto, photos: [], extras: p.data.extras ? { ...p.data.extras, photos: [] } : p.data.extras };
      const { error } = await sb.from('pets').update({ photo_url: null, data }).eq('id', id);
      if (error) r.erros.push(`pet ${id}: ${error.message}`);
    }
    const a = await sb.from('funnel_events').delete().lt('created_at', limiteEv);
    if (a.error) r.erros.push(`funnel_events: ${a.error.message}`);
    const b = await sb.from('webhook_logs').delete().lt('created_at', limiteWh);
    if (b.error) r.erros.push(`webhook_logs: ${b.error.message}`);
  }
  return r;
}
