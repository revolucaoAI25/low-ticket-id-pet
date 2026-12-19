'use client';

import {
  AlertTriangle,
  Check,
  ClipboardList,
  Download,
  FileText,
  HeartPulse,
  IdCard,
  ImagePlus,
  Mail,
  MapPin,
  Palette,
  PawPrint,
  Phone,
  Plus,
  QrCode,
  Stethoscope,
  Trophy,
  Users,
  X,
  type LucideIcon,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SiteSettings } from '@/config/site';
import { DocImage } from '@/components/DocImage';
import { BreedPicker } from '@/components/quiz/BreedPicker';
import { PhotoPicker } from '@/components/quiz/PhotoPicker';
import { TeamPicker } from '@/components/quiz/TeamPicker';
import { Logo } from '@/components/ui';
import { buildDocContext } from '@/lib/doc-context';
import { buildPackage } from '@/lib/docs/package';
import { formatPhone } from '@/lib/format';
import { compressImage } from '@/lib/image';
import { FAVORITE_COLORS, PERSONALITIES, doPet, g, hasName, petName, type EmergencyContact, type PetData, type PetExtras, type Tutor } from '@/lib/pet';
import { quizStore } from '@/lib/quiz-store';
import { SPECIES, getSpecies } from '@/lib/species';
import { allTeams } from '@/lib/teams';
import { track } from '@/lib/tracking';
import type { ExtraKind } from '@/lib/natal/pacote';
import type { PackageFile } from '@/lib/docs/package';

interface FileLink {
  name: string;
  url: string;
  kind: string;
}
interface PetView {
  id: string;
  slug: string;
  data: PetData;
  files: FileLink[];
  submitted: boolean;
}
interface Order {
  paid: boolean;
  refunded?: boolean;
  customer?: { email: string | null; phone: string | null; name: string | null };
  petsAllowed?: number;
  pets?: PetView[];
  bonusLinks?: { label: string; url: string }[];
  /** Order bumps personalizados comprados (Kit Natal, Figurinhas). */
  extras?: { id: string; name: string; kind: ExtraKind }[];
  /** Produtos online personalizados comprados (Plano Alimentar, Calculadora). */
  produtos?: { id: string; label: string; url: string }[];
}
interface Draft {
  id?: string;
  data: PetData;
}

const SRD = 'SRD (vira-lata)';

export function Confirmar({ token, settings }: { token: string; settings: SiteSettings }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [tab, setTab] = useState(0);
  const [agree, setAgree] = useState(false);
  // Veio de um link de arquivo que já venceu (/a/...): explica e mostra o botão de gerar de novo.
  const [expirado, setExpirado] = useState(false);
  useEffect(() => setExpirado(new URLSearchParams(window.location.search).has('expirado')), []);
  // Cópia gerada no aparelho: só se o envio do kit gerado de novo falhar (download de blob falha em vários Androids).
  const [locais, setLocais] = useState<Record<string, Local[]>>({});
  // Foto de lead antigo pode ter sido apagada na limpeza do armazenamento: pede de novo antes de gerar.
  const semFoto = drafts.some((d) => !d.data.photo);
  const [phase, setPhase] = useState<{ step: string; pct: number } | null>(null);
  const [failed, setFailed] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/pedido?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
      if (r.status === 404) return setError('Não encontramos esse pedido. Confira o link do e-mail.');
      if (!r.ok) return setError('Não foi possível carregar agora. Tente de novo em instantes.');
      const d: Order = await r.json();
      setOrder(d);
      if (d.paid) {
        const pending: Draft[] = (d.pets ?? []).filter((p) => !p.submitted).map((p) => ({ id: p.id, data: p.data }));
        if (!d.pets?.length) {
          // Comprou sem lead salvo: aproveita o quiz deste navegador, se houver.
          const local = quizStore.get().pet;
          pending.push({ data: local.name || local.species ? local : {} });
        }
        setDrafts(pending);
      }
    } catch {
      setError('Sem conexão. Tente de novo.');
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!order || order.paid || order.refunded) return;
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [order, load]);

  const call = useCallback(
    async (payload: Record<string, unknown>) => {
      const r = await fetch('/api/pedido', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, ...payload }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `erro ${r.status}`);
      return d;
    },
    [token],
  );

  async function generate() {
    setFailed('');
    const total = drafts.length;
    try {
      for (const [i, d] of drafts.entries()) {
        const label = total > 1 ? ` (${i + 1}/${total})` : '';
        setPhase({ step: `Salvando os dados${label}…`, pct: 3 });
        const { pet } = (await call({ action: 'save', pet: d })) as { pet: PetView };
        const phone = pet.data.tutors?.find((t) => t.phone)?.phone || order?.customer?.phone || '';
        const ctx = buildDocContext({ pet: pet.data, settings, seed: pet.id, slug: pet.slug, phone });
        const kinds = [...new Set((order?.extras ?? []).map((x) => x.kind))];
        const span = kinds.length ? 50 : 70;
        const files: PackageFile[] = await buildPackage(ctx, (n, t) => setPhase({ step: `Gerando os documentos ${doPet(pet.data)}${label}…`, pct: 5 + Math.round((n / t) * span) }));
        if (kinds.length) {
          const { buildExtras } = await import('@/lib/natal/pacote');
          const what = kinds.length > 1 ? 'o Kit Natal e as figurinhas' : kinds[0] === 'natal' ? 'o Kit Natal' : 'as figurinhas';
          files.push(...(await buildExtras(pet.data, kinds, (n, t) => setPhase({ step: `Criando ${what} ${doPet(pet.data)}${label}…`, pct: 55 + Math.round((n / t) * 20) }))));
        }
        setPhase({ step: `Enviando os arquivos${label}…`, pct: 78 });
        const { urls } = (await call({ action: 'upload-urls', petId: pet.id, files: files.map((f) => f.name) })) as { urls: Record<string, { signedUrl: string; path: string }> };
        let sent = 0;
        for (const f of files) {
          const u = urls[f.name];
          if (!u) throw new Error(`sem link de envio para ${f.name}`);
          const r = await fetch(u.signedUrl, { method: 'PUT', headers: { 'content-type': f.type, 'x-upsert': 'true' }, body: f.blob });
          if (!r.ok) throw new Error(`upload ${f.name} ${r.status}`);
          setPhase({ step: `Enviando os arquivos${label}…`, pct: 78 + Math.round((++sent / files.length) * 17) });
        }
        setPhase({ step: 'Mandando tudo pro seu e-mail…', pct: 97 });
        await call({ action: 'finish', petId: pet.id, files: files.map((f) => ({ name: f.label, path: urls[f.name].path, kind: f.kind })) });
      }
      track('KitGerado', { pets: total }, { pixel: false });
      setPhase(null);
      await load();
    } catch (e) {
      console.error(e);
      setPhase(null);
      setFailed('Algo deu errado ao gerar o kit. Seus dados estão salvos: é só tentar de novo. Se continuar, fale com o suporte.');
    }
  }

  /**
   * Kit arquivado (a limpeza apaga o PDF e o ZIP do Storage depois de 24 horas): gera de novo no aparelho,
   * com os mesmos dados, foto e semente, e envia de novo para o Storage (mais 24 horas). Os botões baixam por
   * link normal, que funciona em qualquer celular. Se o envio falhar, baixa a cópia do aparelho.
   */
  async function regenerar(pet: PetView) {
    setFailed('');
    try {
      setPhase({ step: `Gerando o kit ${doPet(pet.data)} de novo…`, pct: 3 });
      const phone = pet.data.tutors?.find((t) => t.phone)?.phone || order?.customer?.phone || '';
      const ctx = buildDocContext({ pet: pet.data, settings, seed: pet.id, slug: pet.slug, phone });
      const all = await buildPackage(ctx, (n, t) => setPhase({ step: `Gerando o kit ${doPet(pet.data)} de novo…`, pct: 5 + Math.round((n / t) * 75) }));
      const files = all.filter((f) => KIT_KINDS.has(f.kind));
      try {
        setPhase({ step: 'Preparando os downloads…', pct: 82 });
        const { urls } = (await call({ action: 'regen-upload-urls', petId: pet.id, files: files.map((f) => f.name) })) as { urls: Record<string, { signedUrl: string; path: string }> };
        let sent = 0;
        for (const f of files) {
          const u = urls[f.name];
          if (!u) throw new Error(`sem link de envio para ${f.name}`);
          const r = await fetch(u.signedUrl, { method: 'PUT', headers: { 'content-type': f.type, 'x-upsert': 'true' }, body: f.blob });
          if (!r.ok) throw new Error(`upload ${f.name} ${r.status}`);
          setPhase({ step: 'Preparando os downloads…', pct: 82 + Math.round((++sent / files.length) * 15) });
        }
        await call({ action: 'regen-finish', petId: pet.id, files: files.map((f) => ({ name: f.label, path: urls[f.name].path, kind: f.kind })) });
        setLocais((c) => {
          const n = { ...c };
          delete n[pet.id];
          return n;
        });
        await load();
      } catch (e) {
        console.error('regen upload', e);
        setLocais((c) => ({ ...c, [pet.id]: files.map((f) => ({ label: f.label, kind: f.kind, blob: f.blob })) }));
      }
      track('KitRegerado', {}, { pixel: false });
      setPhase(null);
    } catch (e) {
      console.error(e);
      setPhase(null);
      setFailed('Algo deu errado ao gerar o kit. Tente de novo. Se continuar, fale com o suporte.');
    }
  }

  /** Bump personalizado aprovado depois do kit (ou o pet já tinha o kit): gera só ele. */
  async function generateExtras(original: PetView, kinds: ExtraKind[], newPhotos: string[] = []) {
    setFailed('');
    let pet = original;
    try {
      if (newPhotos.length) {
        setPhase({ step: 'Salvando as fotos novas…', pct: 3 });
        pet = ((await call({ action: 'extra-photos', petId: pet.id, photos: newPhotos })) as { pet: PetView }).pet;
      }
      const what = kinds.length > 1 ? 'o Kit Natal e as figurinhas' : kinds[0] === 'natal' ? 'o Kit Natal' : 'as figurinhas';
      setPhase({ step: `Criando ${what} ${doPet(pet.data)}…`, pct: 5 });
      const { buildExtras } = await import('@/lib/natal/pacote');
      const files = await buildExtras(pet.data, kinds, (n, t) => setPhase({ step: `Criando ${what} ${doPet(pet.data)}…`, pct: 5 + Math.round((n / t) * 70) }));
      setPhase({ step: 'Enviando os arquivos…', pct: 78 });
      const { urls } = (await call({ action: 'extra-upload-urls', petId: pet.id, files: files.map((f) => f.name) })) as { urls: Record<string, { signedUrl: string; path: string }> };
      let sent = 0;
      for (const f of files) {
        if (!urls[f.name]) throw new Error(`sem link de envio para ${f.name}`);
        const r = await fetch(urls[f.name].signedUrl, { method: 'PUT', headers: { 'content-type': f.type, 'x-upsert': 'true' }, body: f.blob });
        if (!r.ok) throw new Error(`upload ${f.name} ${r.status}`);
        setPhase({ step: 'Enviando os arquivos…', pct: 78 + Math.round((++sent / files.length) * 17) });
      }
      setPhase({ step: 'Mandando pro seu e-mail…', pct: 97 });
      await call({ action: 'extra-finish', petId: pet.id, files: files.map((f) => ({ name: f.label, path: urls[f.name].path, kind: f.kind })) });
      track('ExtraGerado', { kinds: kinds.join(',') }, { pixel: false });
      setPhase(null);
      await load();
    } catch (e) {
      console.error(e);
      setPhase(null);
      setFailed('Algo deu errado ao gerar. Tente de novo. Se continuar, fale com o suporte.');
    }
  }

  if (error)
    return (
      <Shell>
        <p className="card mt-8 p-6 text-center font-bold">{error}</p>
      </Shell>
    );
  if (!order)
    return (
      <Shell>
        <div className="mx-auto mt-16 h-14 w-14 animate-spin rounded-full border-[6px] border-linha border-t-roxo" />
      </Shell>
    );
  if (!order.paid)
    return (
      <Shell>
        <div className="card mt-8 p-6 text-center">
          {order.refunded ? (
            <p className="font-bold">Este pedido foi reembolsado. Se foi um engano, fale com {settings.support.email}.</p>
          ) : (
            <>
              <div className="mx-auto h-12 w-12 animate-spin rounded-full border-[5px] border-linha border-t-roxo" />
              <h1 className="h-display mt-4 text-2xl">Aguardando a confirmação do pagamento</h1>
              <p className="mt-2 font-semibold text-cacau/70">Assim que confirmar, esta página libera sozinha.</p>
            </>
          )}
        </div>
      </Shell>
    );

  if (phase)
    return (
      <Shell>
        <div className="mt-10 text-center">
          <div className="mx-auto h-3 w-full overflow-hidden rounded-full bg-linha">
            <div className="h-full rounded-full bg-gradient-to-r from-coral to-roxo transition-[width] duration-300" style={{ width: `${phase.pct}%` }} />
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-roxo">{phase.pct}%</p>
          <h1 className="h-display mt-2 text-2xl">{phase.step}</h1>
          <p className="mt-2 font-semibold text-cacau/65">Não feche esta página. Leva menos de um minuto.</p>
        </div>
      </Shell>
    );

  const done = (order.pets ?? []).filter((p) => p.submitted);
  const canAdd = (order.pets?.length ?? 0) + drafts.filter((d) => !d.id).length < (order.petsAllowed ?? 1);
  const email = order.customer?.email;

  return (
    <Shell>
      {!!order.produtos?.length && <Produtos itens={order.produtos} />}
      {done.length > 0 && expirado && (
        <p className="mt-5 rounded-2xl bg-mel/25 p-4 text-center text-[15px] font-bold leading-snug text-cacau">
          Esse link de download já expirou, mas está tudo salvo aqui. Toque em &quot;Baixar meu kit de novo&quot; ou em &quot;Gerar agora&quot;: sai igualzinho, em segundos.
        </p>
      )}
      {done.length > 0 && <Done pets={done} email={email} bonusLinks={order.bonusLinks ?? []} extras={order.extras ?? []} onGenerate={generateExtras} locais={locais} onRegenerar={regenerar} />}
      {done.length > 0 && !drafts.length && failed && <p className="mt-3 rounded-xl bg-red-50 p-3 text-center text-sm font-bold text-red-700">{failed}</p>}

      {drafts.length > 0 && (
        <>
          <section className="pt-5 text-center">
            <span className="chip !bg-[#E6F4EA] !text-verde">
              <Check size={14} strokeWidth={3} /> Pagamento confirmado
            </span>
            <h1 className="h-display mt-3 text-[28px] leading-tight">Confira os dados e receba o kit</h1>
            <p className="mt-2 font-semibold text-cacau/70">É assim que tudo vai sair nos documentos. Complete o que quiser: quanto mais completo, mais bonito fica.</p>
          </section>
          <div className="mt-4 flex gap-3 rounded-2xl border-2 border-mel/60 bg-[#FFF6E5] p-4 text-[14px] font-semibold leading-snug">
            <AlertTriangle className="mt-0.5 shrink-0 text-[#B45309]" size={20} />
            <p>
              <b>Você preenche isso uma vez só.</b> Revise com calma: depois de gerar, os documentos são enviados e não dá para editar por aqui.
            </p>
          </div>

          {drafts.length > 1 && (
            <div className="mt-5 flex gap-2 rounded-full bg-white p-1 shadow-card">
              {drafts.map((d, i) => (
                <button key={i} type="button" onClick={() => setTab(i)} className={`flex-1 rounded-full px-3 py-2 text-sm font-bold ${i === tab ? 'bg-roxo text-white' : 'text-cacau/70'}`}>
                  {hasName(d.data) ? petName(d.data) : `Pet ${i + 1}`}
                </button>
              ))}
            </div>
          )}

          <PetForm
            key={tab}
            extras={order.extras ?? []}
            draft={drafts[Math.min(tab, drafts.length - 1)]}
            settings={settings}
            fallbackPhone={order.customer?.phone ?? ''}
            onChange={(data) => setDrafts((cur) => cur.map((d, i) => (i === Math.min(tab, cur.length - 1) ? { ...d, data } : d)))}
          />

          {canAdd && (
            <button
              type="button"
              onClick={() => {
                setDrafts((cur) => [...cur, { data: {} }]);
                setTab(drafts.length);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-roxo/40 py-4 font-bold text-roxo"
            >
              <Plus size={18} strokeWidth={2.6} /> Você comprou +1 pet: preencher o próximo
            </button>
          )}

          <section className="card mt-8 p-5">
            <label className="flex cursor-pointer items-start gap-3 text-[15px] font-bold leading-snug">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#6F2A7A]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              Conferi tudo com atenção. Sei que depois de gerar o kit não dá para alterar os dados.
            </label>
            {semFoto && (
              <p className="mt-3 rounded-xl bg-mel/25 p-3 text-center text-sm font-bold text-cacau">
                Falta a foto {drafts.length > 1 ? 'de um dos pets' : 'do pet'}. Toque na foto lá em cima para enviar e depois gere o kit.
              </p>
            )}
            <button type="button" disabled={!agree || semFoto} onClick={generate} className="btn-cta shine mt-4 disabled:opacity-50">
              <Mail size={20} /> Gerar meu kit e enviar pro e-mail
            </button>
            {email && <p className="mt-3 text-center text-sm font-bold text-cacau/60">Vamos enviar para {email}</p>}
            {failed && <p className="mt-3 rounded-xl bg-red-50 p-3 text-center text-sm font-bold text-red-700">{failed}</p>}
          </section>
        </>
      )}

      {!drafts.length && canAdd && done.length > 0 && (
        <button type="button" onClick={() => setDrafts([{ data: {} }])} className="btn-primary mt-6 w-full">
          <Plus size={18} /> Montar o kit do próximo pet
        </button>
      )}

      <footer className="mt-12 text-center text-xs font-semibold leading-relaxed text-cacau/55">
        Dúvidas? {settings.support.email}
        <br />
        <br />
        Produto digital personalizado de uso pessoal. Não tem validade oficial e não substitui documentos emitidos por médico-veterinário ou órgãos públicos.
      </footer>
    </Shell>
  );
}

/** Atalho para os produtos online comprados no pós-compra (abrem em outra página, com o link que também foi por e-mail). */
function Produtos({ itens }: { itens: { id: string; label: string; url: string }[] }) {
  return (
    <section className="mt-5 rounded-2xl border-2 border-roxo/15 bg-white p-4">
      <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-roxo">Também no seu pedido</p>
      <div className="mt-2 grid gap-2">
        {itens.map((p) => (
          <a key={p.id} href={p.url} target="_blank" rel="noopener" className="flex items-center justify-between gap-3 rounded-xl bg-areia/60 px-4 py-3 font-bold text-cacau">
            <span>{p.label}</span>
            <span className="flex-none text-roxo">Abrir →</span>
          </a>
        ))}
      </div>
      <p className="mt-2 text-[13px] font-semibold text-cacau/55">Os links também foram para o seu e-mail. Primeiro confira os dados abaixo para receber o kit.</p>
    </section>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-[520px] px-4 pb-16 pt-4">
      <div className="flex justify-center">
        <Logo size={92} priority />
      </div>
      {children}
    </div>
  );
}

/* ---------------- kit enviado ---------------- */

const PERSONAL_KINDS = new Set(['natal-arte', 'natal-pdf', 'natal-zip', 'figurinha', 'figurinhas-zip']);
/** Arquivos principais do kit (ficam 24 horas no servidor; depois, o cliente gera de novo no aparelho). */
const KIT_KINDS = new Set(['kit-pdf', 'bonus-pdf', 'zip']);
type Local = { label: string; kind: string; blob: Blob };

/**
 * Link de download do Storage: `?download=` faz o Supabase responder como anexo, com o nome certo.
 * No Android o Chrome entrega para o gerenciador de downloads (vai para Downloads), sem abrir aba nova.
 */
const comDownload = (url: string, name: string) => (url.includes('/storage/v1/object/public/') ? `${url}${url.includes('?') ? '&' : '?'}download=${encodeURIComponent(name)}` : url);
const doStorage = (url: string) => url.includes('/storage/v1/object/public/');

/** Baixa a cópia gerada no aparelho, criando o link na hora do toque (link de blob antigo falha em alguns Androids). */
function baixarLocal(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Done({
  pets,
  email,
  bonusLinks,
  extras,
  onGenerate,
  locais,
  onRegenerar,
}: {
  pets: PetView[];
  email?: string | null;
  bonusLinks: { label: string; url: string }[];
  extras: { id: string; name: string; kind: ExtraKind }[];
  onGenerate: (pet: PetView, kinds: ExtraKind[], photos?: string[]) => void;
  locais: Record<string, Local[]>;
  onRegenerar: (pet: PetView) => void;
}) {
  const icon: Record<string, LucideIcon> = { 'kit-pdf': FileText, 'bonus-pdf': FileText, zip: ImagePlus, ficha: QrCode };
  const label: Record<string, string> = {
    'kit-pdf': 'Documentos para imprimir (PDF)',
    'bonus-pdf': 'Bônus: Kit Aniversário e Quem Cuida (PDF)',
    zip: 'Imagens soltas (.zip, opcional)',
    ficha: 'Identidade do QR Code',
  };
  return (
    <section className="anim-fade-up pt-5">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-verde text-white">
          <Check size={34} strokeWidth={3} />
        </div>
        <h1 className="h-display mt-4 text-[28px] leading-tight">Pronto! O kit chegou no seu e-mail</h1>
        <p className="mt-2 font-semibold text-cacau/70">
          {email ? `Enviamos tudo para ${email}. ` : ''}Não achou? Olhe o spam e a aba Promoções. Os arquivos também estão aqui:
        </p>
      </div>
      {pets.map((p) => (
        <div key={p.id} className="card mt-5 p-4">
          <p className="font-display text-lg font-semibold">Kit {doPet(p.data)}</p>
          <div className="mt-3 space-y-2">
            {!p.files.some((f) => f.kind === 'kit-pdf') && !locais[p.id] && (
              <div className="rounded-2xl border-2 border-dashed border-roxo/40 bg-white p-4 text-center">
                <p className="text-sm font-semibold text-cacau/70">Os PDFs estão anexados no e-mail que você recebeu. Se preferir, gere o kit de novo aqui: sai igualzinho, em segundos.</p>
                <button type="button" onClick={() => onRegenerar(p)} className="btn-cta shine mt-3">
                  <RefreshCw size={18} /> Baixar meu kit de novo
                </button>
              </div>
            )}
            {(locais[p.id] ?? []).map((f) => {
              const I = icon[f.kind] ?? Download;
              return (
                <button type="button" key={f.kind} onClick={() => baixarLocal(f.blob, f.label)} className="flex w-full items-center gap-3 rounded-2xl bg-areia/60 p-3 text-left font-bold active:bg-areia">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-roxo">
                    <I size={20} />
                  </span>
                  <span className="flex-1">{label[f.kind] ?? f.label}</span>
                  <Download size={18} className="text-cacau/50" />
                </button>
              );
            })}
            {p.files.filter((f) => !PERSONAL_KINDS.has(f.kind) && !(locais[p.id] && KIT_KINDS.has(f.kind))).map((f) => {
              const I = icon[f.kind] ?? Download;
              return (
                <a
                  key={f.url}
                  href={comDownload(f.url, f.name)}
                  {...(doStorage(f.url) ? {} : { target: '_blank', rel: 'noreferrer' })}
                  className="flex items-center gap-3 rounded-2xl bg-areia/60 p-3 font-bold active:bg-areia"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-roxo">
                    <I size={20} />
                  </span>
                  <span className="flex-1">{label[f.kind] ?? f.name}</span>
                  <Download size={18} className="text-cacau/50" />
                </a>
              );
            })}
          </div>
          <Personal pet={p} extras={extras} onGenerate={onGenerate} />
        </div>
      ))}
      {bonusLinks.length > 0 && (
        <div className="card mt-5 p-4">
          <p className="font-display text-lg font-semibold">Guias em PDF</p>
          <div className="mt-3 space-y-2">
            {bonusLinks.map((b) => (
              <a key={b.url} href={b.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-areia/60 p-3 font-bold active:bg-areia">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-roxo">
                  <FileText size={20} />
                </span>
                <span className="flex-1">{b.label.replace(/^Bônus: /, '')}</span>
                <Download size={18} className="text-cacau/50" />
              </a>
            ))}
          </div>
        </div>
      )}
      <p className="mt-4 text-center text-sm font-semibold text-cacau/65">
        Dica: para o RG, a CNH e as carteirinhas, use papel fotográfico ou couchê e plastifique. A tag ossinho fica ótima num porta-tag de pet shop.
      </p>
    </section>
  );
}

/* ---------------- order bumps personalizados ---------------- */

async function shareFile(url: string, name: string) {
  try {
    const blob = await (await fetch(url)).blob();
    const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
    const file = new File([blob], `${name.replace(/\.[a-z0-9]+$/i, '')}.${ext}`, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return;
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return;
  }
  window.open(url, '_blank');
}

/** Baixa o arquivo para o aparelho (no Android vai para Downloads e aparece na galeria). */
async function saveFile(url: string, name: string) {
  // Arquivo do Storage: link direto com ?download= (o Android entrega ao gerenciador de downloads).
  // Baixar via blob depois de um fetch falha em vários Androids e nos navegadores do Instagram/Facebook.
  if (doStorage(url)) {
    const ext = url.split('?')[0].match(/\.([a-z0-9]+)$/i)?.[1] ?? '';
    const a = document.createElement('a');
    a.href = comDownload(url, `${name.replace(/\.[a-z0-9]+$/i, '')}${ext ? `.${ext}` : ''}`);
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  try {
    const blob = await (await fetch(url)).blob();
    const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name.replace(/\.[a-z0-9]+$/i, '')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch {
    window.open(url, '_blank');
  }
}

export function Personal({
  pet,
  extras,
  onGenerate,
}: {
  pet: PetView;
  extras: { id: string; name: string; kind: ExtraKind }[];
  onGenerate: (pet: PetView, kinds: ExtraKind[], photos?: string[]) => void;
}) {
  const [ios, setIos] = useState(false);
  const [novas, setNovas] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const baixar = async (url: string, name: string) => {
    setBusy(url);
    await saveFile(url, name);
    setBusy(null);
  };
  const atuais = [pet.data.photo, ...(pet.data.extras?.photos ?? [])].filter((u): u is string => !!u);
  const cabe = Math.max(0, 6 - atuais.length);
  useEffect(() => setIos(/iPhone|iPad|iPod/.test(navigator.userAgent)), []);
  const arts = pet.files.filter((f) => f.kind === 'natal-arte');
  const natalPdf = pet.files.find((f) => f.kind === 'natal-pdf');
  const natalZip = pet.files.find((f) => f.kind === 'natal-zip');
  const figs = pet.files.filter((f) => f.kind === 'figurinha');
  const figZip = pet.files.find((f) => f.kind === 'figurinhas-zip');
  const missing = extras.filter((x) => (x.kind === 'natal' ? !arts.length : !figs.length));
  const kinds = [...new Set(missing.map((x) => x.kind))];
  const row = 'flex items-center gap-3 rounded-2xl bg-areia/60 p-3 font-bold active:bg-areia';
  return (
    <>
      {kinds.length > 0 && (
        <div className="mt-4 rounded-2xl border-2 border-dashed border-coral bg-[#FFF6F0] p-4 text-center">
          <p className="font-display text-lg font-semibold">{missing.map((x) => x.name).join(' e ')}</p>
          <p className="mt-1 text-sm font-semibold text-cacau/70">Feito com as fotos {doPet(pet.data)}. Fica pronto em segundos e também vai pro seu e-mail.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {[...atuais, ...novas].map((u, i) => (
              <div key={u.slice(-40) + i} className="relative h-16 w-16 overflow-hidden rounded-xl bg-areia">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="h-full w-full object-cover" />
                {i >= atuais.length && (
                  <button type="button" aria-label="Remover foto" onClick={() => setNovas((n) => n.filter((_, j) => j !== i - atuais.length))} className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-cacau/80 text-white">
                    <X size={13} />
                  </button>
                )}
              </div>
            ))}
            {novas.length < cabe && (
              <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-coral bg-white text-roxo">
                <ImagePlus size={20} />
                <span className="text-[10px] font-bold text-cacau/60">Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const d = await compressImage(f);
                      setNovas((n) => [...n, d]);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>
          <p className="mt-2 text-[12px] font-semibold text-cacau/55">Quer mais variedade? Adicione mais fotos (até 6 no total). Cada figurinha e cada arte usa uma delas.</p>
          <button type="button" onClick={() => onGenerate(pet, kinds, novas.filter(Boolean))} className="btn-cta shine mt-3">
            Gerar agora
          </button>
        </div>
      )}
      {arts.length > 0 && (
        <div className="mt-5">
          <p className="font-display text-lg font-semibold">🎄 Kit Natal e Ano Novo</p>
          <p className="text-[13px] font-semibold text-cacau/60">
            {ios ? 'Toque numa arte e escolha "Salvar Imagem": ela vai para as suas Fotos. Dali é só postar ou mandar no WhatsApp.' : 'Toque numa arte para salvar no celular: ela vai para a galeria (pasta Downloads). Dali é só postar ou mandar no WhatsApp.'}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {arts.map((f, i) => (
              <button key={f.url} type="button" onClick={() => {
                  const n = f.name.replace(/[^a-zA-Z0-9]+/g, '-').replace(/-jpg$/, '') || `arte-${i + 1}`;
                  return ios ? shareFile(f.url, n) : baixar(f.url, n);
                }} className="block overflow-hidden rounded-xl bg-areia/60 active:scale-[.98]" aria-label={`Salvar ou compartilhar: ${f.name}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt={f.name} loading="lazy" className="aspect-[4/5] w-full object-contain" />
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-2">
            {natalPdf && (
              <button type="button" onClick={() => baixar(natalPdf.url, 'Cartoes-e-etiquetas-para-imprimir')} className={`${row} w-full text-left`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-roxo">
                  <FileText size={20} />
                </span>
                <span className="flex-1">{busy === natalPdf.url ? 'Baixando…' : 'Baixar cartões e etiquetas para imprimir (PDF)'}</span>
                <Download size={18} className="text-cacau/50" />
              </button>
            )}
            {natalZip && (
              <button type="button" onClick={() => baixar(natalZip.url, 'Artes-de-Natal-e-Ano-Novo')} className={`${row} w-full text-left`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-roxo">
                  <ImagePlus size={20} />
                </span>
                <span className="flex-1">{busy === natalZip.url ? 'Baixando…' : 'Baixar todas as artes (.zip)'}</span>
                <Download size={18} className="text-cacau/50" />
              </button>
            )}
          </div>
        </div>
      )}
      {figs.length > 0 && (
        <div className="mt-5">
          <p className="font-display text-lg font-semibold">💬 Figurinhas para o WhatsApp</p>
          <p className="text-[13px] font-semibold leading-snug text-cacau/65">Elas já vêm sem fundo, no formato de figurinha. Siga o passo a passo do seu celular:</p>
          <GuiaFigurinhas ios={ios} />
          <p className="mt-4 text-sm font-extrabold text-cacau/80">{ios ? 'Toque numa figurinha para salvar:' : 'Toque nas figurinhas para salvar no celular:'}</p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {figs.map((f, i) => (
              <button
                key={f.url}
                type="button"
                onClick={() => (ios ? shareFile(f.url, `figurinha-${i + 1}`) : baixar(f.url, `figurinha-${i + 1}`))}
                className="aspect-square rounded-xl bg-[repeating-conic-gradient(#f1e7da_0_25%,#fbf6ef_0_50%)] bg-[length:16px_16px] p-1 active:scale-95"
                aria-label={`Salvar a figurinha ${f.name}`}
                disabled={busy === f.url}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt={f.name} loading="lazy" className="h-full w-full object-contain" />
              </button>
            ))}
          </div>
          {figZip && (
            <button type="button" onClick={() => baixar(figZip.url, 'Figurinhas')} className={`${row} mt-3 w-full text-left`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-roxo">
                <ImagePlus size={20} />
              </span>
              <span className="flex-1">{busy === figZip.url ? 'Baixando…' : 'Baixar todas as figurinhas (.zip, com instruções)'}</span>
              <Download size={18} className="text-cacau/50" />
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Passos({ itens }: { itens: React.ReactNode[] }) {
  return (
    <ol className="mt-3 space-y-2.5">
      {itens.map((t, i) => (
        <li key={i} className="flex gap-3 text-[14.5px] font-semibold leading-snug">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-roxo text-[13px] font-extrabold text-white">{i + 1}</span>
          <span className="pt-0.5">{t}</span>
        </li>
      ))}
    </ol>
  );
}

/** Passo a passo bem mastigado para colocar as figurinhas no WhatsApp (Android e iPhone). */
function GuiaFigurinhas({ ios }: { ios: boolean }) {
  const [tab, setTab] = useState<'android' | 'iphone'>(ios ? 'iphone' : 'android');
  useEffect(() => setTab(ios ? 'iphone' : 'android'), [ios]);
  const [plano, setPlano] = useState(false);
  return (
    <div className="mt-3 rounded-2xl border-2 border-linha bg-white p-4">
      <div className="flex gap-1 rounded-full bg-areia/70 p-1">
        {(
          [
            ['android', 'Android'],
            ['iphone', 'iPhone'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`flex-1 rounded-full py-2 text-sm font-extrabold ${tab === id ? 'bg-roxo text-white' : 'text-cacau/70'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'android' ? (
        <Passos
          itens={[
            <>Aqui embaixo, <b>toque nas figurinhas que você quer</b>. Cada toque salva uma no celular (aparece o aviso de download).</>,
            <>Abra o <b>WhatsApp</b> e entre em qualquer conversa (pode ser a sua própria, &quot;Você&quot;).</>,
            <>Toque na <b>carinha 😊</b> ao lado de onde você digita e depois na aba de <b>figurinhas</b> (o quadradinho com a pontinha dobrada).</>,
            <>Toque em <b>Criar</b> (o botão com <b>+</b> ou lápis) e escolha a figurinha que você salvou. Ela fica na pasta <b>Downloads</b>.</>,
            <>Toque em <b>Enviar</b>. Ela vai como figurinha, sem fundo. 🎉</>,
            <>Toque na figurinha que você enviou e escolha <b>Adicionar aos favoritos ⭐</b>. Pronto: ela fica na estrelinha das suas figurinhas para usar sempre.</>,
          ]}
        />
      ) : (
        <Passos
          itens={[
            <>Aqui embaixo, <b>toque numa figurinha</b> e escolha <b>Salvar Imagem</b>. Ela vai para o app <b>Fotos</b>. Repita com as que você quiser.</>,
            <>Abra o <b>WhatsApp</b> e entre em qualquer conversa (pode ser a sua própria, &quot;Você&quot;).</>,
            <>Toque no ícone de <b>figurinha</b> (o quadradinho ao lado de onde você digita).</>,
            <>Toque em <b>Criar figurinha</b> (o botão com <b>+</b>) e escolha a figurinha que você salvou.</>,
            <>Toque em <b>Enviar</b> (a setinha). Ela vai como figurinha, sem fundo. 🎉</>,
            <>Toque na figurinha que você enviou e escolha <b>Favoritar ⭐</b>. Pronto: ela fica na estrelinha das suas figurinhas para usar sempre.</>,
          ]}
        />
      )}
      <button type="button" onClick={() => setPlano((v) => !v)} className="mt-4 text-sm font-extrabold text-roxo underline">
        {plano ? 'Fechar' : `Não achou o botão "Criar"? Veja o plano B`}
      </button>
      {plano && (
        <div className="mt-2 rounded-xl bg-areia/60 p-3">
          <p className="text-[13.5px] font-semibold leading-snug">Primeiro, atualize o WhatsApp na {tab === 'iphone' ? 'App Store' : 'Play Store'} e tente de novo. Se ainda não aparecer, use um app gratuito que coloca todas de uma vez:</p>
          <Passos
            itens={[
              <>Baixe o app <b>Sticker.ly</b> na {tab === 'iphone' ? 'App Store' : 'Play Store'} (é grátis).</>,
              <>Abra o app, toque no <b>+</b> e escolha criar um <b>pacote de figurinhas</b>.</>,
              <>Escolha as figurinhas que você salvou (pelo menos 3).</>,
              <>Toque em <b>Adicionar ao WhatsApp</b> e confirme. Elas aparecem juntas na aba de figurinhas do WhatsApp.</>,
            ]}
          />
        </div>
      )}
    </div>
  );
}

/* ---------------- formulário ---------------- */

function Card({ icon: Icon, title, hint, children }: { icon: LucideIcon; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card mt-4 p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F7EEF8] text-roxo">
          <Icon size={20} />
        </span>
        <div>
          <h2 className="font-display text-lg font-semibold leading-tight">{title}</h2>
          {hint && <p className="text-[13px] font-semibold text-cacau/60">{hint}</p>}
        </div>
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, optional, children }: { label: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-cacau/55">
        {label}
        {optional && <span className="font-bold normal-case tracking-normal text-cacau/40"> (opcional)</span>}
      </span>
      {children}
    </label>
  );
}

const inputCls = 'input !min-h-[50px] !text-base';

function PetForm({
  draft,
  settings,
  fallbackPhone,
  onChange,
  extras = [],
}: {
  draft: Draft;
  settings: SiteSettings;
  fallbackPhone: string;
  onChange: (d: PetData) => void;
  extras?: { id: string; name: string; kind: ExtraKind }[];
}) {
  const d = draft.data;
  const ex: PetExtras = d.extras ?? {};
  const set = (patch: Partial<PetData>) => onChange({ ...d, ...patch });
  const setEx = (patch: Partial<PetExtras>) => onChange({ ...d, extras: { ...ex, ...patch } });
  const species = getSpecies(d.species);
  const teams = useMemo(() => allTeams(settings.extraTeams), [settings.extraTeams]);
  const [teamOpen, setTeamOpen] = useState(false);
  const tutors: Tutor[] = d.tutors?.length ? d.tutors : [{ name: '', phone: fallbackPhone }];
  const contacts: EmergencyContact[] = ex.contacts?.length ? ex.contacts : [{ name: '', phone: '', relation: '' }];
  const photos = ex.photos ?? [];
  const ctx = useMemo(() => buildDocContext({ pet: { ...d, tutors }, settings, seed: draft.id || 'confirmar', phone: fallbackPhone }), [d, tutors, settings, draft.id, fallbackPhone]);

  // Garante que o telefone do quiz já venha no primeiro tutor.
  useEffect(() => {
    if (!d.tutors?.length) set({ tutors });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <Card icon={PawPrint} title="Foto e dados principais">
        <PhotoPicker value={d.photo} species={d.species} onChange={(photo) => set({ photo })} />
        <Field label="Nome">
          <input className={inputCls} value={d.name ?? ''} onChange={(e) => set({ name: e.target.value })} autoCapitalize="words" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Espécie">
            <select className={inputCls} value={d.species ?? ''} onChange={(e) => set({ species: (e.target.value || undefined) as PetData['species'] })}>
              <option value="">—</option>
              {SPECIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Sexo">
            <select className={inputCls} value={d.sex ?? ''} onChange={(e) => set({ sex: (e.target.value || undefined) as PetData['sex'] })}>
              <option value="">—</option>
              <option value="macho">Macho</option>
              <option value="femea">Fêmea</option>
            </select>
          </Field>
        </div>
        <Field label="Raça">
          <div className="mb-2">
            <button
              type="button"
              onClick={() => set({ breed: d.breed === SRD ? '' : SRD })}
              className={`flex w-full items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold ${d.breed === SRD ? 'border-roxo bg-[#F7EEF8] text-roxo' : 'border-linha bg-white'}`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${d.breed === SRD ? 'border-roxo bg-roxo text-white' : 'border-linha'}`}>
                {d.breed === SRD && <Check size={13} strokeWidth={3.5} />}
              </span>
              Sem raça definida (vira-lata)
            </button>
          </div>
          {d.breed !== SRD && <BreedPicker breeds={(species?.breeds ?? []).filter((b) => b !== SRD)} value={d.breed ?? ''} onChange={(v) => set({ breed: v })} />}
        </Field>
        <Field label="Personalidade">
          <select className={inputCls} value={d.personality ?? ''} onChange={(e) => set({ personality: (e.target.value || undefined) as PetData['personality'] })}>
            <option value="">—</option>
            {Object.entries(PERSONALITIES).map(([k, v]) => (
              <option key={k} value={k}>
                {g(d, v.m, v.f)}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Certidão de">
            <select className={inputCls} value={d.origin ?? ''} onChange={(e) => set({ origin: (e.target.value || undefined) as PetData['origin'] })}>
              <option value="">—</option>
              <option value="nascimento">Nascimento</option>
              <option value="adocao">Adoção</option>
            </select>
          </Field>
          <Field label={d.origin === 'adocao' ? 'Data da adoção' : 'Nascimento'}>
            <input className={inputCls} type="date" max={new Date().toISOString().slice(0, 10)} value={d.date ?? ''} onChange={(e) => set({ date: e.target.value })} />
          </Field>
        </div>
        {d.origin === 'adocao' && (
          <div className="mt-3">
            <Field label="Data de nascimento (opcional, se souber)">
              <input className={inputCls} type="date" max={new Date().toISOString().slice(0, 10)} value={d.birthDate ?? ''} onChange={(e) => set({ birthDate: e.target.value || undefined })} />
            </Field>
            <p className="mt-1 text-xs text-cacau/60">Se preencher, o RG, a CNH, o passaporte e a carteira de vacinação mostram a data de nascimento, e o kit ganha também a certidão de nascimento.</p>
          </div>
        )}
      </Card>

      <Card icon={Trophy} title="Time do coração" hint="Para a carteirinha de torcedor.">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-areia/60 p-3">
          <span className="font-bold">{d.team?.none ? 'Não torce' : d.team?.name || 'Nenhum time escolhido'}</span>
          <button type="button" className="text-sm font-extrabold text-roxo" onClick={() => setTeamOpen((o) => !o)}>
            {teamOpen ? 'Fechar' : 'Trocar'}
          </button>
        </div>
        {teamOpen && (
          <TeamPicker
            teams={teams}
            value={d.team}
            onPick={(t) => {
              set({ team: t });
              setTeamOpen(false);
            }}
          />
        )}
      </Card>

      <Card icon={Users} title="Tutores" hint="O telefone aparece na identidade que abre pelo QR Code.">
        {tutors.map((t, i) => (
          <div key={i} className="relative space-y-2 rounded-2xl bg-areia/50 p-3">
            {tutors.length > 1 && (
              <button
                type="button"
                aria-label="Remover tutor"
                onClick={() => set({ tutors: tutors.filter((_, j) => j !== i) })}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-cacau/40"
              >
                <X size={18} />
              </button>
            )}
            <input
              className={inputCls}
              placeholder={`Nome do tutor ${i + 1}`}
              value={t.name}
              onChange={(e) => set({ tutors: tutors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
              autoCapitalize="words"
            />
            <input
              className={inputCls}
              type="tel"
              placeholder="WhatsApp (opcional)"
              value={formatPhone(t.phone)}
              onChange={(e) => set({ tutors: tutors.map((x, j) => (j === i ? { ...x, phone: e.target.value.replace(/\D/g, '').slice(0, 11) } : x)) })}
            />
          </div>
        ))}
        {tutors.length < 4 && (
          <button type="button" onClick={() => set({ tutors: [...tutors, { name: '' }] })} className="flex items-center gap-2 text-sm font-extrabold text-roxo">
            <Plus size={16} strokeWidth={2.8} /> Adicionar mais um tutor
          </button>
        )}
      </Card>

      <Card icon={MapPin} title="Endereço" hint="Vai na identidade do QR Code, pra quem encontrar saber onde ele mora.">
        <Field label="Cidade">
          <input className={inputCls} placeholder="Ex.: Belo Horizonte - MG" value={d.address?.city ?? ''} onChange={(e) => set({ address: { ...d.address, city: e.target.value } })} />
        </Field>
        <Field label="Rua e número" optional>
          <input className={inputCls} value={d.address?.street ?? ''} onChange={(e) => set({ address: { ...d.address, street: e.target.value } })} />
        </Field>
        <Field label="Bairro" optional>
          <input className={inputCls} value={d.address?.district ?? ''} onChange={(e) => set({ address: { ...d.address, district: e.target.value } })} />
        </Field>
      </Card>

      <Card icon={HeartPulse} title="Saúde" hint="Importante pra quem encontrar ou cuidar dele.">
        <Field label="Alergias" optional>
          <input className={inputCls} placeholder="Ex.: frango, dipirona" value={ex.allergies ?? ''} onChange={(e) => setEx({ allergies: e.target.value })} />
        </Field>
        <Field label="Remédios de uso contínuo" optional>
          <input className={inputCls} value={ex.medications ?? ''} onChange={(e) => setEx({ medications: e.target.value })} />
        </Field>
        <Field label="Cuidados especiais" optional>
          <input className={inputCls} placeholder="Ex.: cardiopata, não enxerga bem" value={ex.conditions ?? ''} onChange={(e) => setEx({ conditions: e.target.value })} />
        </Field>
      </Card>

      <Card icon={IdCard} title="Identificação">
        <Field label="Pelagem e sinais" optional>
          <input className={inputCls} placeholder="Ex.: caramelo com mancha branca no peito" value={ex.coat ?? ''} onChange={(e) => setEx({ coat: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Porte" optional>
            <select className={inputCls} value={ex.size ?? ''} onChange={(e) => setEx({ size: e.target.value })}>
              <option value="">—</option>
              <option>Mini</option>
              <option>Pequeno</option>
              <option>Médio</option>
              <option>Grande</option>
              <option>Gigante</option>
            </select>
          </Field>
          <Field label="Peso" optional>
            <input className={inputCls} placeholder="Ex.: 8 kg" value={ex.weight ?? ''} onChange={(e) => setEx({ weight: e.target.value })} />
          </Field>
        </div>
        <Field label="Nº do microchip" optional>
          <input className={inputCls} inputMode="numeric" value={ex.microchip ?? ''} onChange={(e) => setEx({ microchip: e.target.value })} />
        </Field>
        <Field label="Nº do RG Animal (SinPatinhas)" optional>
          <input className={inputCls} value={ex.rgAnimal ?? ''} onChange={(e) => setEx({ rgAnimal: e.target.value })} />
        </Field>
      </Card>

      <Card icon={Stethoscope} title="Veterinário">
        <Field label="Nome do(a) veterinário(a)" optional>
          <input className={inputCls} value={ex.vetName ?? ''} onChange={(e) => setEx({ vetName: e.target.value })} />
        </Field>
        <Field label="Clínica" optional>
          <input className={inputCls} value={ex.vetClinic ?? ''} onChange={(e) => setEx({ vetClinic: e.target.value })} />
        </Field>
        <Field label="Telefone da clínica" optional>
          <input className={inputCls} type="tel" value={formatPhone(ex.vetPhone)} onChange={(e) => setEx({ vetPhone: e.target.value.replace(/\D/g, '').slice(0, 11) })} />
        </Field>
      </Card>

      <Card icon={Phone} title="Contatos de emergência" hint="Se não conseguirem falar com os tutores.">
        {contacts.map((c, i) => (
          <div key={i} className="space-y-2 rounded-2xl bg-areia/50 p-3">
            <input className={inputCls} placeholder="Nome" value={c.name} onChange={(e) => setEx({ contacts: contacts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
            <div className="grid grid-cols-2 gap-2">
              <input
                className={inputCls}
                type="tel"
                placeholder="Telefone"
                value={formatPhone(c.phone)}
                onChange={(e) => setEx({ contacts: contacts.map((x, j) => (j === i ? { ...x, phone: e.target.value.replace(/\D/g, '').slice(0, 11) } : x)) })}
              />
              <input className={inputCls} placeholder="Parentesco" value={c.relation ?? ''} onChange={(e) => setEx({ contacts: contacts.map((x, j) => (j === i ? { ...x, relation: e.target.value } : x)) })} />
            </div>
          </div>
        ))}
        {contacts.length < 3 && (
          <button type="button" className="flex items-center gap-2 text-sm font-extrabold text-roxo" onClick={() => setEx({ contacts: [...contacts, { name: '', phone: '', relation: '' }] })}>
            <Plus size={16} strokeWidth={2.8} /> Adicionar contato
          </button>
        )}
      </Card>

      <Card icon={ClipboardList} title="Rotina" hint="Vai no Kit Quem Cuida (pet sitter, avós, hotel).">
        <Field label="Ração / comida" optional>
          <input className={inputCls} value={ex.food ?? ''} onChange={(e) => setEx({ food: e.target.value })} />
        </Field>
        <Field label="Horários e quantidade" optional>
          <input className={inputCls} placeholder="Ex.: 8h e 18h, 1 xícara" value={ex.feedingTimes ?? ''} onChange={(e) => setEx({ feedingTimes: e.target.value })} />
        </Field>
        <Field label="Passeios e brincadeiras" optional>
          <input className={inputCls} value={ex.walks ?? ''} onChange={(e) => setEx({ walks: e.target.value })} />
        </Field>
        <Field label="Manias e o que ama" optional>
          <input className={inputCls} value={ex.habits ?? ''} onChange={(e) => setEx({ habits: e.target.value })} />
        </Field>
        <Field label="O que não pode" optional>
          <input className={inputCls} value={ex.forbidden ?? ''} onChange={(e) => setEx({ forbidden: e.target.value })} />
        </Field>
      </Card>

      <Card
        icon={Palette}
        title="Para os bônus"
        hint={
          extras.length
            ? `A cor e as fotos entram no Kit Aniversário${extras.some((x) => x.kind === 'natal') ? ', no Kit Natal' : ''}${extras.some((x) => x.kind === 'figurinhas') ? ' e nas figurinhas (cada figurinha usa uma das fotos)' : ''}. Coloque fotos bem nítidas, com o rostinho dele.`
            : 'A cor e as fotos entram no Kit Aniversário.'
        }
      >
        <Field label="Cor favorita">
          <div className="flex flex-wrap gap-2.5">
            {FAVORITE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={c.label}
                onClick={() => setEx({ favoriteColor: c.hex })}
                className={`flex h-11 w-11 items-center justify-center rounded-full border-4 text-white transition-transform active:scale-90 ${ex.favoriteColor === c.hex ? 'scale-110 border-cacau' : 'border-white shadow-card'}`}
                style={{ background: c.hex }}
              >
                {ex.favoriteColor === c.hex && <Check size={18} strokeWidth={3.5} />}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Mais fotos (até 3)" optional>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) =>
              photos[i] ? (
                <div key={i} className="relative aspect-square overflow-hidden rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photos[i]} alt="" className="h-full w-full object-cover" />
                  <button type="button" aria-label="Remover foto" onClick={() => setEx({ photos: photos.filter((_, j) => j !== i) })} className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-cacau/80 text-white">
                    <X size={15} />
                  </button>
                </div>
              ) : i === photos.length ? (
                <label key={i} className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-coral bg-white text-roxo">
                  <ImagePlus size={24} />
                  <span className="text-[11px] font-bold text-cacau/60">Adicionar</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setEx({ photos: [...photos, await compressImage(f)] });
                    }}
                  />
                </label>
              ) : (
                <div key={i} className="aspect-square rounded-xl bg-areia/50" />
              ),
            )}
          </div>
        </Field>
      </Card>

      <section className="mt-8">
        <h2 className="h-display text-xl">Veja como vai ficar</h2>
        <p className="mt-1 text-sm font-semibold text-cacau/60">Atualiza enquanto você preenche.</p>
        <div className="no-scrollbar -mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
          {(
            [
              ['rg', 0, 'RG · frente'],
              ['rg', 1, 'RG · verso'],
              ['cnh', 0, 'CNH Pet'],
              ['tag', 0, 'Tag ossinho'],
              ['ficha', 0, 'Identidade do QR'],
            ] as const
          ).map(([doc, page, label]) => (
            <figure key={label} className="w-[78%] shrink-0 snap-center">
              <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-white p-3 shadow-card">
                <DocImage doc={doc} page={page} ctx={ctx} scale={0.45} className={doc === 'ficha' ? 'h-full' : 'w-full'} format={doc === 'tag' ? 'png' : undefined} />
              </div>
              <figcaption className="mt-1 text-center text-xs font-bold text-cacau/60">{label}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
