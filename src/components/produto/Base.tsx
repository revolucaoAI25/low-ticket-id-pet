'use client';

import { Printer } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Logo } from '@/components/ui';
import { CORPOS, KCAL_PADRAO, perfilInicial, type Atividade, type Corpo, type Perfil } from '@/lib/nutricao';
import { doPet, petName, type PetData } from '@/lib/pet';

export type PetItem = { id: string; data: PetData };

const LS = (id: string) => `cdf:nutri:${id}`;

/** Perfil do pet: cadastro do kit → o que já foi salvo no servidor → o que está neste aparelho. */
export function usePerfil(token: string, pet: PetItem) {
  const salvo = pet.data.extras?.nutri as Partial<Perfil> | undefined;
  const [perfil, setPerfil] = useState<Perfil>(() => ({ ...perfilInicial(pet.data), ...(salvo ?? {}) }) as Perfil);
  const [confirmado, setConfirmado] = useState(!!salvo?.peso);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS(pet.id));
      if (raw) {
        setPerfil((p) => ({ ...p, ...JSON.parse(raw) }));
        setConfirmado(true);
      } else {
        setPerfil({ ...perfilInicial(pet.data), ...(salvo ?? {}) } as Perfil);
        setConfirmado(!!salvo?.peso);
      }
    } catch {
      /* sem storage */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet.id]);
  const salvar = (p: Perfil) => {
    setPerfil(p);
    setConfirmado(true);
    try {
      localStorage.setItem(LS(pet.id), JSON.stringify(p));
    } catch {
      /* sem storage */
    }
    fetch('/api/produto', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, petId: pet.id, perfil: p }) }).catch(() => undefined);
  };
  return { perfil, confirmado, salvar, editar: () => setConfirmado(false) };
}

/** Estado local simples guardado no aparelho (checklist, rações da calculadora...). */
export function useLocal<T>(key: string, inicial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(inicial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      setV(raw ? (JSON.parse(raw) as T) : inicial);
    } catch {
      setV(inicial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [
    v,
    (n: T) => {
      setV(n);
      try {
        localStorage.setItem(key, JSON.stringify(n));
      } catch {
        /* sem storage */
      }
    },
  ];
}

export function Cabecalho({ titulo, sub, pets, atual, onPet }: { titulo: string; sub: string; pets: PetItem[]; atual: PetItem; onPet: (id: string) => void }) {
  const foto = atual.data.photo?.startsWith('http') ? atual.data.photo : undefined;
  return (
    <header className="relative overflow-hidden bg-roxo-escuro px-4 pb-7 pt-5 text-white">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-roxo/60 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-mel/20 blur-2xl" />
      <div className="relative mx-auto flex max-w-[680px] items-center justify-between">
        <div className="rounded-xl bg-white/95 px-2 py-1">
          <Logo size={64} priority />
        </div>
        <button type="button" onClick={() => window.print()} className="no-print flex items-center gap-1.5 rounded-full border border-white/30 px-3.5 py-2 text-[13px] font-bold">
          <Printer size={16} /> Salvar em PDF
        </button>
      </div>
      <div className="relative mx-auto mt-5 flex max-w-[680px] items-center gap-4">
        <div className="h-20 w-20 flex-none overflow-hidden rounded-full border-4 border-mel bg-white/10 sm:h-24 sm:w-24">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt={petName(atual.data)} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-4xl">{atual.data.species === 'gato' ? '🐱' : '🐶'}</div>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.18em] text-mel">{sub}</p>
          <h1 className="mt-1 font-display text-[26px] font-semibold leading-[1.1] sm:text-[32px]">
            {titulo} {doPet(atual.data)}
          </h1>
        </div>
      </div>
      {pets.length > 1 && (
        <div className="no-print relative mx-auto mt-4 flex max-w-[680px] gap-2 overflow-x-auto">
          {pets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPet(p.id)}
              className={`flex-none rounded-full px-4 py-2 text-sm font-bold ${p.id === atual.id ? 'bg-mel text-cacau' : 'bg-white/10 text-white'}`}
            >
              {petName(p.data)}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}

export function Secao({ id, n, titulo, sub, children }: { id: string; n?: number; titulo: string; sub?: string; children: ReactNode }) {
  return (
    <section id={id} className="print-break scroll-mt-20 py-7">
      <div className="flex items-start gap-3">
        {n != null && <span className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-full bg-roxo font-display text-lg font-semibold text-white">{n}</span>}
        <div>
          <h2 className="font-display text-[23px] font-semibold leading-tight text-roxo-escuro sm:text-[26px]">{titulo}</h2>
          {sub && <p className="mt-1 text-[15px] font-semibold leading-snug text-cacau/65">{sub}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Silhueta vista de cima, com a cintura que muda do magro ao obeso. */
export function Silhueta({ cintura, gato, ativo }: { cintura: number; gato?: boolean; ativo?: boolean }) {
  const meio = 50;
  const pts: [number, number][] = [
    [6, 24],
    [19, 38],
    [20 * cintura, 60],
    [gato ? 14 : 16, 76],
    [7, 88],
  ];
  const lado = (s: 1 | -1) => pts.map(([w, y]) => [meio + s * w, y] as [number, number]);
  const dir = lado(1);
  const esq = lado(-1).reverse();
  const todos = [...dir, ...esq];
  let d = `M ${todos[0][0]} ${todos[0][1]}`;
  for (let i = 0; i < todos.length; i++) {
    const p0 = todos[(i - 1 + todos.length) % todos.length];
    const p1 = todos[i];
    const p2 = todos[(i + 1) % todos.length];
    const p3 = todos[(i + 2) % todos.length];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const cor = ativo ? '#6f2a7a' : '#cdbba6';
  return (
    <svg viewBox="0 0 100 110" className="h-full w-full" aria-hidden>
      <ellipse cx="50" cy="15" rx={gato ? 10 : 11} ry={gato ? 10 : 12} fill={cor} />
      {gato ? (
        <>
          <path d="M41 9 L43 1 L47 7 Z M59 9 L57 1 L53 7 Z" fill={cor} />
        </>
      ) : (
        <>
          <ellipse cx="38.5" cy="14" rx="3.5" ry="7" fill={cor} />
          <ellipse cx="61.5" cy="14" rx="3.5" ry="7" fill={cor} />
        </>
      )}
      <path d={d} fill={cor} />
      <path d={gato ? 'M50 88 C 52 98 60 102 66 98' : 'M50 88 L50 104'} stroke={cor} strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Chips<T extends string | number | boolean>({ valor, opcoes, onChange }: { valor: T; opcoes: { v: T; t: string; d?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(opcoes.length, 3)}, minmax(0, 1fr))` }}>
      {opcoes.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          onClick={() => onChange(o.v)}
          className={`rounded-xl border-2 px-2 py-2.5 text-center leading-tight ${valor === o.v ? 'border-roxo bg-roxo/10 text-roxo' : 'border-linha bg-white text-cacau/80'}`}
        >
          <span className="block text-[15px] font-bold">{o.t}</span>
          {o.d && <span className="mt-0.5 block text-[11.5px] font-semibold opacity-70">{o.d}</span>}
        </button>
      ))}
    </div>
  );
}

const Rotulo = ({ children, dica }: { children: ReactNode; dica?: string }) => (
  <div className="mb-2 mt-5">
    <p className="text-[15px] font-extrabold text-cacau">{children}</p>
    {dica && <p className="text-[13px] font-semibold text-cacau/55">{dica}</p>}
  </div>
);

/** Personalização: confirma peso, idade, corpo e ração antes de calcular. */
export function PerfilForm({ pet, inicial, onSalvar, curto }: { pet: PetData; inicial: Perfil; onSalvar: (p: Perfil) => void; curto?: boolean }) {
  const [p, setP] = useState<Perfil>(inicial);
  const [pesoTxt, setPesoTxt] = useState(String(inicial.peso).replace('.', ','));
  const [anos, setAnos] = useState(Math.floor(inicial.idadeMeses / 12));
  const [meses, setMeses] = useState(inicial.idadeMeses % 12);
  const [kcalTxt, setKcalTxt] = useState(inicial.kcalKg === KCAL_PADRAO[inicial.especie] ? '' : String(inicial.kcalKg));
  const gato = p.especie === 'gato';
  const peso = parseFloat(pesoTxt.replace(',', '.'));
  const pesoOk = peso > 0.3 && peso < 120;
  const nome = petName(pet);

  const enviar = () => {
    if (!pesoOk) return;
    const kcal = parseInt(kcalTxt, 10);
    onSalvar({ ...p, peso, idadeMeses: Math.max(1, anos * 12 + meses), kcalKg: kcal >= 2000 && kcal <= 6000 ? kcal : KCAL_PADRAO[p.especie] });
  };

  return (
    <div className="card p-5">
      <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-roxo">Personalização · 1 minuto</p>
      <h2 className="mt-1 font-display text-[22px] font-semibold leading-tight text-cacau">Confirme os dados {doPet(pet)} para deixar tudo sob medida</h2>

      <Rotulo dica="Use uma balança: suba com ele no colo e desconte o seu peso.">Peso atual (kg)</Rotulo>
      <input
        inputMode="decimal"
        value={pesoTxt}
        onChange={(e) => setPesoTxt(e.target.value.replace(/[^\d.,]/g, ''))}
        className={`w-full rounded-xl border-2 bg-white px-4 py-3 text-lg font-bold outline-none focus:border-roxo ${pesoOk || !pesoTxt ? 'border-linha' : 'border-[#d8342c]'}`}
        placeholder="Ex.: 8,5"
      />

      <Rotulo>Idade</Rotulo>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-2 rounded-xl border-2 border-linha bg-white px-3 py-2">
          <input type="number" min={0} max={30} value={anos} onChange={(e) => setAnos(Math.max(0, Math.min(30, +e.target.value || 0)))} className="w-full bg-transparent text-lg font-bold outline-none" />
          <span className="font-semibold text-cacau/60">anos</span>
        </label>
        <label className="flex items-center gap-2 rounded-xl border-2 border-linha bg-white px-3 py-2">
          <input type="number" min={0} max={11} value={meses} onChange={(e) => setMeses(Math.max(0, Math.min(11, +e.target.value || 0)))} className="w-full bg-transparent text-lg font-bold outline-none" />
          <span className="font-semibold text-cacau/60">meses</span>
        </label>
      </div>

      {!curto && (
        <>
          <Rotulo>{gato ? 'É castrado(a)?' : 'É castrado(a)?'}</Rotulo>
          <Chips valor={p.castrado} onChange={(v) => setP({ ...p, castrado: v })} opcoes={[{ v: true, t: 'Sim' }, { v: false, t: 'Não' }]} />

          <Rotulo>Nível de atividade</Rotulo>
          <Chips<Atividade>
            valor={p.atividade}
            onChange={(v) => setP({ ...p, atividade: v })}
            opcoes={
              gato
                ? [
                    { v: 'baixa', t: 'Baixa', d: 'Dorme quase o dia todo' },
                    { v: 'normal', t: 'Normal', d: 'Brinca todo dia' },
                    { v: 'alta', t: 'Alta', d: 'Muito agitado ou sai de casa' },
                  ]
                : [
                    { v: 'baixa', t: 'Baixa', d: 'Pouco passeio' },
                    { v: 'normal', t: 'Normal', d: 'Passeio todo dia' },
                    { v: 'alta', t: 'Alta', d: 'Corre, trabalha ou faz esporte' },
                  ]
            }
          />

          <Rotulo dica="Passe a mão nas costelas e olhe de cima. Escolha o mais parecido.">Como está o corpo {doPet(pet)}?</Rotulo>
          <div className="grid grid-cols-4 gap-2">
            {CORPOS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setP({ ...p, corpo: c.id as Corpo })}
                className={`rounded-xl border-2 px-1 pb-2 pt-1 text-center ${p.corpo === c.id ? 'border-roxo bg-roxo/10' : 'border-linha bg-white'}`}
              >
                <div className="mx-auto h-16 w-12">
                  <Silhueta cintura={c.cintura} gato={gato} ativo={p.corpo === c.id} />
                </div>
                <span className={`block text-[12px] font-bold leading-tight ${p.corpo === c.id ? 'text-roxo' : 'text-cacau/70'}`}>{c.nome}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] font-semibold leading-snug text-cacau/60">{CORPOS.find((c) => c.id === p.corpo)?.sinais}</p>

          <Rotulo dica="No saco da ração, procure “energia metabolizável”. Se não achar, deixe em branco que usamos a média.">Calorias da ração (kcal/kg)</Rotulo>
          <input
            inputMode="numeric"
            value={kcalTxt}
            onChange={(e) => setKcalTxt(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="w-full rounded-xl border-2 border-linha bg-white px-4 py-3 text-lg font-bold outline-none focus:border-roxo"
            placeholder={`Ex.: ${KCAL_PADRAO[p.especie]} (média)`}
          />

          <Rotulo>Refeições por dia</Rotulo>
          <Chips valor={p.refeicoes} onChange={(v) => setP({ ...p, refeicoes: v })} opcoes={[{ v: 1, t: '1' }, { v: 2, t: '2' }, { v: 3, t: '3' }]} />
        </>
      )}

      <button type="button" disabled={!pesoOk} onClick={enviar} className="btn-cta mt-6 disabled:opacity-50">
        {curto ? 'Calcular' : `Montar o plano ${doPet(pet)}`}
      </button>
      {!pesoOk && pesoTxt && <p className="mt-2 text-center text-sm font-bold text-[#d8342c]">Confira o peso de {nome}.</p>}
    </div>
  );
}

export function Indisponivel({ motivo }: { motivo: string }) {
  const txt =
    motivo === 'nao-comprado'
      ? 'Este produto não aparece no seu pedido. Se você acabou de comprar, espere 1 minutinho e atualize a página: a confirmação do pagamento pode levar alguns instantes.'
      : motivo === 'offline'
        ? 'Estamos com uma instabilidade agora. Tente de novo em alguns minutos.'
        : 'Não encontramos este acesso. Use o link exatamente como chegou no seu e-mail.';
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center px-6 text-center">
      <Logo size={110} priority />
      <p className="mt-6 text-[17px] font-semibold leading-relaxed text-cacau/80">{txt}</p>
      <button type="button" onClick={() => location.reload()} className="btn-primary mt-6">
        Atualizar
      </button>
    </div>
  );
}
