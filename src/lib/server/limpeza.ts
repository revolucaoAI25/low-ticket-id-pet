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
 * - Kit de quem pagou (PDF, ZIP, Natal, figurinhas) depois de HORAS_KIT horas. O cliente gera de novo no aparelho dele,
 *   pela página de acesso, igual ao original (mesmos dados, foto e semente).
 *
 * Nunca é apagado: a ficha do QR Code e as fotos de quem pagou, nem as imagens do site.
 */
export const DIAS_LEAD = 10;
export const DIAS_REEMBOLSO = 15;
/** Kit de quem pagou: PDF, ZIP e bumps saem depois de 12 horas (os PDFs continuam anexados no e-mail e o cliente gera de novo na página de acesso). A ficha do QR Code fica sempre. */
export const HORAS_KIT = 12;
/** PDFs e ZIP do kit: 1 hora basta (os PDFs vão anexados no e-mail e a tela final baixa do próprio aparelho). */
export const HORAS_KIT_PDF = 1;
const KINDS_PDF = new Set(['kit-pdf', 'bonus-pdf', 'zip']);
/** Validade de cada arquivo do kit, em horas (a ficha do QR Code não vence). */
export const horasDoArquivo = (kind: string) => (kind === 'ficha' ? Infinity : KINDS_PDF.has(kind) ? HORAS_KIT_PDF : HORAS_KIT);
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
    kitsAntigos: Categoria;
  };
  manter: { kitsPagos: Categoria; fotosPagas: Categoria; fotosLeadsRecentes: Categoria };
  tabelas: { eventosAntigos: number; webhooksAntigos: number };
  /** Fichas do QR Code antigas, geradas em resolução de impressão: são comprimidas no mesmo endereço (o QR continua igual). */
  fichas: { pesadas: Categoria; comprimidas: number; economia: number };
  erros: string[];
};

const FICHA_PESADA = 450_000;

/** Reduz a ficha para 1080 px de largura (tela de celular), no mesmo caminho: o QR Code continua apontando para ela. */
async function comprimirFicha(path: string): Promise<number> {
  const sb = db()!;
  const { data, error } = await sb.storage.from(BUCKET_KITS).download(path);
  if (error || !data) throw new Error(error?.message ?? 'download');
  const antes = data.size;
  const sharp = (await import('sharp')).default;
  const buf = await sharp(Buffer.from(await data.arrayBuffer()))
    .resize({ width: 1080, withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  if (buf.length >= antes * 0.9) return 0;
  const up = await sb.storage.from(BUCKET_KITS).upload(path, buf, { contentType: 'image/jpeg', upsert: true });
  if (up.error) throw new Error(up.error.message);
  return antes - buf.length;
}

const dia = 86_400_000;
const vazio = (): Categoria => ({ arquivos: 0, bytes: 0 });
const soma = (c: Categoria, a: Arq) => {
  c.arquivos++;
  c.bytes += a.size;
};

/**
 * Lista os arquivos dos buckets numa consulta só (função `arquivos_storage`, ver supabase/limpeza.sql).
 * A API de Storage só lista uma pasta por vez: com milhares de pets isso vira milhares de chamadas
 * e o Supabase recusa ("Too many connections").
 */
async function listarTudo(): Promise<Record<string, Arq[]>> {
  const sb = db()!;
  const out: Record<string, Arq[]> = { [BUCKET_PHOTOS]: [], [BUCKET_KITS]: [] };
  for (let off = 0; ; off += 1000) {
    const { data, error } = await sb.rpc('arquivos_storage').range(off, off + 999);
    if (error) {
      if (/arquivos_storage/.test(error.message) || error.code === 'PGRST202')
        throw new Error('Falta criar a função arquivos_storage no Supabase: abra o SQL Editor e rode o arquivo supabase/limpeza.sql (uma vez só).');
      throw new Error(`arquivos: ${error.message}`);
    }
    const rows = (data ?? []) as { bucket: string; path: string; size: number; created: string }[];
    for (const r of rows) out[r.bucket]?.push({ path: r.path, size: Number(r.size) || 0, created: Date.parse(r.created) || 0 });
    if (rows.length < 1000) break;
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

/** A função da Vercel tem 60 s: o que não der tempo fica para a próxima rodada (diária ou no botão). */
let prazo = 0;

async function remover(bucket: string, paths: string[], erros: string[]) {
  const sb = db()!;
  for (let i = 0; i < paths.length; i += 100) {
    if (Date.now() > prazo) {
      erros.push(`${bucket}: faltaram ${paths.length - i} arquivos (tempo esgotado). Clique em Limpar agora de novo.`);
      return;
    }
    const { error } = await sb.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) erros.push(`${bucket}: ${error.message}`);
  }
}

/**
 * Rápida (sem listar o Storage): tira os arquivos de kit vencidos (PDFs e ZIP: 1 hora; Natal e figurinhas: 12 horas),
 * pela lista de arquivos de cada pet.
 * Roda depois de cada kit gerado (o cron da Vercel no plano gratuito é só uma vez por dia).
 */
export async function arquivarKits(limite = 40): Promise<number> {
  const sb = db();
  if (!sb) return 0;
  const agora = Date.now();
  const corte = agora - HORAS_KIT_PDF * 3_600_000;
  const vencido = (f: { kind: string; at?: string }, enviado: string) => agora - Date.parse(f.at ?? enviado) > horasDoArquivo(f.kind) * 3_600_000;
  const { data, error } = await sb
    .from('pets')
    .select('id, files, submitted_at')
    .not('submitted_at', 'is', null)
    .lt('submitted_at', new Date(corte).toISOString())
    .order('submitted_at', { ascending: false })
    .limit(2000);
  if (error) throw new Error(error.message);
  let feitos = 0;
  for (const p of (data ?? []) as { id: string; files: { url: string; kind: string; at?: string }[] | null; submitted_at: string }[]) {
    if (feitos >= limite) break;
    const vencidos = (p.files ?? []).filter((f) => vencido(f, p.submitted_at));
    if (!vencidos.length) continue;
    const paths = vencidos.map((f) => caminho(f.url, BUCKET_KITS)).filter((c): c is string => !!c && !c.startsWith('fichas/'));
    if (paths.length) {
      const { error: e } = await sb.storage.from(BUCKET_KITS).remove(paths);
      if (e) throw new Error(e.message);
    }
    const files = (p.files ?? []).filter((f) => !vencidos.includes(f));
    await sb.from('pets').update({ files }).eq('id', p.id);
    feitos++;
  }
  return feitos;
}

export async function limpar(executar: boolean): Promise<Relatorio> {
  const sb = db();
  if (!sb) throw new Error('Supabase não configurado');
  const agora = Date.now();
  prazo = agora + 48_000;
  const r: Relatorio = {
    executado: executar,
    buckets: {},
    apagar: { fotosLeadsAntigos: vazio(), fotosSemUso: vazio(), kitsSemUso: vazio(), reembolsados: vazio(), kitsAntigos: vazio() },
    manter: { kitsPagos: vazio(), fotosPagas: vazio(), fotosLeadsRecentes: vazio() },
    tabelas: { eventosAntigos: 0, webhooksAntigos: 0 },
    fichas: { pesadas: vazio(), comprimidas: 0, economia: 0 },
    erros: [],
  };

  // Em sequência (não em paralelo) para usar uma conexão por vez no plano gratuito.
  const todos = await pets();
  const arquivos = await listarTudo();
  const fotos = arquivos[BUCKET_PHOTOS];
  const kits = arquivos[BUCKET_KITS];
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
  const pesadas: Arq[] = [];
  const petsArquivados = new Set<string>();
  const kitsUsados = new Set([...todos.values()].flatMap((p) => (p.files ?? []).map((f) => caminho(f.url, BUCKET_KITS)).filter(Boolean) as string[]));
  for (const a of kits) {
    const p = a.path.startsWith('fichas/') ? fichas.get(a.path) : todos.get(a.path.split('/')[0]);
    const s = situacao(p);
    const velho = agora - a.created > DIAS_ORFAO * dia;
    if (s === 'reembolsado') {
      soma(r.apagar.reembolsados, a);
      apagarKits.push(a.path);
    } else if (s === 'pago' && !a.path.startsWith('fichas/') && agora - a.created > (/\/(kit\.pdf|bonus\.pdf|imagens\.zip)$/.test(a.path) ? HORAS_KIT_PDF : HORAS_KIT) * 3_600_000) {
      soma(r.apagar.kitsAntigos, a);
      apagarKits.push(a.path);
      petsArquivados.add(p!.id);
    } else if (!kitsUsados.has(a.path) && !a.path.startsWith('fichas/') && velho) {
      soma(r.apagar.kitsSemUso, a);
      apagarKits.push(a.path);
    } else if (s === 'sem-pet' && velho) {
      soma(r.apagar.kitsSemUso, a);
      apagarKits.push(a.path);
    } else {
      soma(r.manter.kitsPagos, a);
      if (a.path.startsWith('fichas/') && a.size > FICHA_PESADA) pesadas.push(a);
    }
  }

  for (const a of pesadas) soma(r.fichas.pesadas, a);

  const limiteEv = new Date(agora - DIAS_EVENTOS * dia).toISOString();
  const limiteWh = new Date(agora - DIAS_WEBHOOK * dia).toISOString();
  const ev = await sb.from('funnel_events').select('id', { count: 'exact', head: true }).lt('created_at', limiteEv);
  const wh = await sb.from('webhook_logs').select('id', { count: 'exact', head: true }).lt('created_at', limiteWh);
  r.tabelas = { eventosAntigos: ev.count ?? 0, webhooksAntigos: wh.count ?? 0 };

  if (executar) {
    await remover(BUCKET_PHOTOS, apagarFotos, r.erros);
    await remover(BUCKET_KITS, apagarKits, r.erros);
    // Kit arquivado: a lista de arquivos do pet fica só com o que ainda existe (a ficha). A página de acesso
    // mostra "Baixar meu kit de novo" e os bumps aparecem para gerar de novo.
    const apagados = new Set(apagarKits);
    for (const id of petsArquivados) {
      if (Date.now() > prazo) break;
      const p = todos.get(id)!;
      const files = (p.files ?? []).filter((f) => {
        const c = caminho(f.url, BUCKET_KITS);
        return !c || !apagados.has(c);
      });
      const { error } = await sb.from('pets').update({ files }).eq('id', id);
      if (error) r.erros.push(`pet ${id}: ${error.message}`);
    }
    // O pet do lead antigo fica sem foto: se ele pagar depois, a página de confirmação pede a foto de novo.
    const ids = [...petsSemFoto];
    for (let i = 0; i < ids.length && Date.now() < prazo; i += 200) {
      const { error } = await sb.from('pets').update({ photo_url: null }).in('id', ids.slice(i, i + 200));
      if (error) r.erros.push(`pets: ${error.message}`);
    }
    for (const id of ids) {
      if (Date.now() > prazo) break;
      const p = todos.get(id)!;
      if (!p.data?.photo && !p.data?.photos?.length && !p.data?.extras?.photos?.length) continue;
      const { photo: _foto, ...resto } = p.data;
      void _foto;
      const data = { ...resto, photos: [], extras: p.data.extras ? { ...p.data.extras, photos: [] } : p.data.extras };
      const { error } = await sb.from('pets').update({ data }).eq('id', id);
      if (error) r.erros.push(`pet ${id}: ${error.message}`);
    }
    for (const f of pesadas) {
      if (Date.now() > prazo) break;
      try {
        const eco = await comprimirFicha(f.path);
        r.fichas.comprimidas++;
        r.fichas.economia += eco;
      } catch (e) {
        r.erros.push(`ficha ${f.path}: ${(e as Error).message}`);
        if (r.erros.length > 20) break;
      }
    }
    const a = await sb.from('funnel_events').delete().lt('created_at', limiteEv);
    if (a.error) r.erros.push(`funnel_events: ${a.error.message}`);
    const b = await sb.from('webhook_logs').delete().lt('created_at', limiteWh);
    if (b.error) r.erros.push(`webhook_logs: ${b.error.message}`);
  }
  return r;
}
