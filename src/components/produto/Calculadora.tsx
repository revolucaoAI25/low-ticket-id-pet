'use client';

import { BadgePercent, Bell, Calendar, Package, Pencil, PiggyBank, Plus, ShoppingCart, Store, Tag, Trash2, TrendingDown, Truck } from 'lucide-react';
import { useState } from 'react';
import { Cabecalho, PerfilForm, Secao, useLocal, usePerfil, type PetItem } from '@/components/produto/Base';
import { formatBRL } from '@/components/ui';
import { calcular, custos, fmtKg, fmtNum, KCAL_PADRAO, PETISCOS, type Perfil, type Racao } from '@/lib/nutricao';
import { doPet, oPet, petName } from '@/lib/pet';

export function Calculadora({ token, pets }: { token: string; pets: PetItem[] }) {
  const aptos = pets.filter((p) => !p.data.species || p.data.species === 'cachorro' || p.data.species === 'gato');
  const [atualId, setAtualId] = useState(aptos[0]?.id);
  const atual = aptos.find((p) => p.id === atualId) ?? aptos[0];
  if (!atual)
    return (
      <div className="mx-auto max-w-[480px] px-6 py-20 text-center text-[17px] font-semibold text-cacau/80">
        A Calculadora é feita para cães e gatos. Fale com o nosso suporte que a gente resolve para o seu pet.
      </div>
    );
  return (
    <div className="min-h-dvh bg-creme pb-16">
      <Cabecalho titulo="Calculadora Economia" sub="Gaste menos, alimente melhor" pets={aptos} atual={atual} onPet={setAtualId} />
      <Conteudo key={atual.id} token={token} pet={atual} />
    </div>
  );
}

function Conteudo({ token, pet }: { token: string; pet: PetItem }) {
  const { perfil, confirmado, salvar, editar } = usePerfil(token, pet);
  if (!confirmado)
    return (
      <main className="mx-auto max-w-[680px] px-4 pt-6">
        <PerfilForm pet={pet.data} inicial={perfil} onSalvar={salvar} />
      </main>
    );
  return <Pronta pet={pet} perfil={perfil} editar={editar} />;
}

const SACOS = [1, 3, 7.5, 10.1, 15, 20];
const novo = (especie: Perfil['especie'], n: number): Racao => ({ id: `r${Date.now().toString(36)}${n}`, nome: '', preco: 0, sacoKg: 10.1, kcalKg: KCAL_PADRAO[especie] });
const EXEMPLO = (especie: Perfil['especie']): Racao[] =>
  especie === 'gato'
    ? [
        { id: 'ex1', nome: 'Premium · saco de 1 kg', preco: 49.9, sacoKg: 1, kcalKg: 3950 },
        { id: 'ex2', nome: 'Premium · saco de 10,1 kg', preco: 329.9, sacoKg: 10.1, kcalKg: 3950 },
        { id: 'ex3', nome: 'Standard · saco de 10,1 kg', preco: 199.9, sacoKg: 10.1, kcalKg: 3400 },
      ]
    : [
        { id: 'ex1', nome: 'Premium · saco de 1 kg', preco: 34.9, sacoKg: 1, kcalKg: 3700 },
        { id: 'ex2', nome: 'Premium · saco de 15 kg', preco: 289.9, sacoKg: 15, kcalKg: 3700 },
        { id: 'ex3', nome: 'Standard · saco de 15 kg', preco: 169.9, sacoKg: 15, kcalKg: 3100 },
      ];

const dinheiro = (v: number) => formatBRL(Math.round(v * 100) / 100);

function Pronta({ pet, perfil, editar }: { pet: PetItem; perfil: Perfil; editar: () => void }) {
  const d = pet.data;
  const nome = petName(d);
  const r = calcular(perfil);
  const [racoes, setRacoes] = useLocal<Racao[]>(`cdf:racoes:${pet.id}`, [{ ...novo(perfil.especie, 0), kcalKg: perfil.kcalKg }]);
  const validas = racoes.filter((x) => x.preco > 0 && x.sacoKg > 0);
  const calc = validas.map((x) => ({ x, c: custos(x, r.kcal) })).sort((a, b) => a.c.dia - b.c.dia);
  const melhor = calc[0];
  const pior = calc[calc.length - 1];
  const economiaAno = calc.length > 1 ? pior.c.ano - melhor.c.ano : 0;
  const maxAno = Math.max(...calc.map((y) => y.c.ano), 1);
  const upd = (id: string, patch: Partial<Racao>) => setRacoes(racoes.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  return (
    <main className="mx-auto max-w-[680px] px-4">
      <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] font-bold">
        <span className="rounded-full bg-white px-3 py-1.5 text-cacau/75 shadow-sm">{fmtKg(perfil.peso)}</span>
        <span className="rounded-full bg-white px-3 py-1.5 text-cacau/75 shadow-sm">{fmtNum(r.kcal)} kcal por dia</span>
        <button type="button" onClick={editar} className="no-print ml-auto flex items-center gap-1 rounded-full border-2 border-linha bg-white px-3 py-1 text-roxo">
          <Pencil size={13} /> Ajustar dados
        </button>
      </div>

      <Secao id="racoes" n={1} titulo="Coloque as rações que você compra" sub={`Preço e tamanho do saco. A conta usa a porção certa ${doPet(d)} para cada ração, porque cada uma rende diferente.`}>
        <div className="space-y-3">
          {racoes.map((x, i) => (
            <div key={x.id} className="card p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-roxo font-display text-sm font-semibold text-white">{i + 1}</span>
                <input
                  value={x.nome}
                  onChange={(e) => upd(x.id, { nome: e.target.value.slice(0, 40) })}
                  placeholder="Nome da ração (ex.: a de sempre)"
                  className="min-w-0 flex-1 border-b-2 border-linha bg-transparent py-1 text-[16px] font-bold outline-none focus:border-roxo"
                />
                {racoes.length > 1 && (
                  <button type="button" aria-label="Remover" onClick={() => setRacoes(racoes.filter((y) => y.id !== x.id))} className="no-print p-1 text-cacau/40">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="rounded-xl border-2 border-linha bg-white px-3 py-2">
                  <span className="block text-[11.5px] font-extrabold uppercase tracking-wide text-cacau/50">Preço do saco</span>
                  <span className="flex items-center gap-1 text-lg font-bold">
                    R$
                    <input
                      inputMode="decimal"
                      value={x.preco ? String(x.preco).replace('.', ',') : ''}
                      onChange={(e) => upd(x.id, { preco: parseFloat(e.target.value.replace(/[^\d,]/g, '').replace(',', '.')) || 0 })}
                      placeholder="0,00"
                      className="w-full bg-transparent outline-none"
                    />
                  </span>
                </label>
                <label className="rounded-xl border-2 border-linha bg-white px-3 py-2">
                  <span className="block text-[11.5px] font-extrabold uppercase tracking-wide text-cacau/50">Calorias (kcal/kg)</span>
                  <input
                    inputMode="numeric"
                    value={x.kcalKg || ''}
                    onChange={(e) => upd(x.id, { kcalKg: parseInt(e.target.value.replace(/\D/g, '').slice(0, 4), 10) || 0 })}
                    placeholder={String(KCAL_PADRAO[perfil.especie])}
                    className="w-full bg-transparent text-lg font-bold outline-none"
                  />
                </label>
              </div>
              <p className="mt-3 text-[11.5px] font-extrabold uppercase tracking-wide text-cacau/50">Tamanho do saco</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SACOS.map((s) => (
                  <button key={s} type="button" onClick={() => upd(x.id, { sacoKg: s })} className={`rounded-full px-3 py-1.5 text-[13.5px] font-bold ${x.sacoKg === s ? 'bg-roxo text-white' : 'bg-areia text-cacau/75'}`}>
                    {fmtNum(s, s % 1 ? 1 : 0)} kg
                  </button>
                ))}
                <input
                  inputMode="decimal"
                  aria-label="Outro tamanho em kg"
                  placeholder="outro"
                  value={SACOS.includes(x.sacoKg) ? '' : String(x.sacoKg).replace('.', ',')}
                  onChange={(e) => upd(x.id, { sacoKg: parseFloat(e.target.value.replace(',', '.')) || 0 })}
                  className="w-20 rounded-full border-2 border-linha bg-white px-3 py-1 text-[13.5px] font-bold outline-none"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="no-print mt-3 grid grid-cols-2 gap-2">
          {racoes.length < 4 && (
            <button type="button" onClick={() => setRacoes([...racoes, { ...novo(perfil.especie, racoes.length), kcalKg: perfil.kcalKg }])} className="btn-ghost !min-h-[46px] !text-[15px]">
              <Plus size={17} /> Comparar outra
            </button>
          )}
          <button type="button" onClick={() => setRacoes(EXEMPLO(perfil.especie))} className="rounded-2xl px-3 text-[14px] font-bold text-roxo underline underline-offset-4">
            Ver um exemplo pronto
          </button>
        </div>
      </Secao>

      {calc.length > 0 && (
        <Secao id="resultado" n={2} titulo="Quanto custa de verdade" sub="Ordenado do mais barato para o mais caro por dia de comida, não pelo preço do saco.">
          {economiaAno > 1 && (
            <div className="mb-3 overflow-hidden rounded-3xl bg-verde p-5 text-white">
              <p className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.16em] text-white/80">
                <PiggyBank size={16} /> Sua economia
              </p>
              <p className="mt-1 font-display text-[40px] font-semibold leading-none">{dinheiro(economiaAno)}</p>
              <p className="mt-1 text-[15px] font-bold text-white/90">
                por ano escolhendo “{melhor.x.nome || 'opção 1'}” no lugar de “{pior.x.nome || 'a mais cara'}”. São {dinheiro(economiaAno / 12)} a mais no bolso todo mês.
              </p>
            </div>
          )}
          <div className="space-y-3">
            {calc.map(({ x, c }, i) => (
              <div key={x.id} className={`card p-4 ${i === 0 && calc.length > 1 ? 'ring-2 ring-verde' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[16px] font-extrabold text-cacau">{x.nome || `Ração ${racoes.indexOf(x) + 1}`}</p>
                  {i === 0 && calc.length > 1 && <span className="flex-none rounded-full bg-verde px-2.5 py-1 text-[11px] font-extrabold uppercase text-white">Mais econômica</span>}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-areia/60 py-2.5">
                    <p className="font-display text-xl font-semibold text-cacau">{dinheiro(c.dia)}</p>
                    <p className="text-[11.5px] font-bold text-cacau/55">por dia</p>
                  </div>
                  <div className="rounded-xl bg-areia/60 py-2.5">
                    <p className="font-display text-xl font-semibold text-cacau">{dinheiro(c.mes)}</p>
                    <p className="text-[11.5px] font-bold text-cacau/55">por mês</p>
                  </div>
                  <div className="rounded-xl bg-areia/60 py-2.5">
                    <p className="font-display text-xl font-semibold text-cacau">{c.duraDias}</p>
                    <p className="text-[11.5px] font-bold text-cacau/55">dias o saco dura</p>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="h-3 overflow-hidden rounded-full bg-areia">
                    <div className={`h-full rounded-full ${i === 0 ? 'bg-verde' : 'bg-roxo/70'}`} style={{ width: `${(c.ano / maxAno) * 100}%` }} />
                  </div>
                  <p className="mt-1.5 text-[13px] font-semibold text-cacau/65">
                    <b className="text-cacau">{dinheiro(c.ano)}</b> por ano · {c.g} g por dia · {dinheiro(c.porKg)} o quilo
                  </p>
                </div>
                {c.duraDias > 42 && (
                  <p className="mt-2 rounded-xl bg-mel/20 p-2.5 text-[13px] font-bold leading-snug text-cacau/80">
                    Este saco dura {c.duraDias} dias para {nome === 'seu pet' ? 'o seu pet' : nome}. Depois de 6 semanas aberto, a ração perde vitaminas e pode rançar: divida em potes bem
                    fechados ou prefira um saco um pouco menor.
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-2xl border-2 border-roxo/20 bg-white p-4">
            <p className="flex items-center gap-2 font-display text-[17px] font-semibold text-roxo">
              <Tag size={17} /> Por que o preço do quilo engana
            </p>
            <p className="mt-1 text-[14px] font-semibold leading-relaxed text-cacau/75">
              Ração mais barata costuma ter menos calorias por quilo. Para alimentar {oPet(d)} do mesmo jeito, você serve mais gramas, e o saco acaba antes.
              Por isso a calculadora compara o <b>custo por dia</b>, não o preço da etiqueta.
            </p>
          </div>
        </Secao>
      )}

      {melhor && <Repor pet={pet} nome={x(melhor)} dura={melhor.c.duraDias} />}

      <Secao id="onde" n={4} titulo="Onde comprar mais barato" sub="O mesmo saco, até 15% mais barato, sem trocar de marca.">
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            [Truck, 'Compra programada', 'Petz, Cobasi e Petlove costumam dar de 5% a 15% de desconto para quem agenda a entrega todo mês. Dá para pausar quando quiser.'],
            [Store, 'Atacarejo', 'Assaí, Atacadão e similares vendem as marcas populares e as premium mais conhecidas por menos. Compare o preço do quilo.'],
            [BadgePercent, 'Cupom de primeira compra', 'Os apps das lojas dão cupom na primeira compra e no aniversário do pet. Cadastre a data no app.'],
            [Package, 'Saco certo para o seu consumo', 'O maior saco que dure até 6 semanas. Maior que isso, a economia vai embora com a ração velha.'],
            [ShoppingCart, 'Comparar 3 lojas antes', 'O mesmo saco varia muito de preço de uma semana para a outra. Use esta calculadora com o preço de cada loja.'],
            [TrendingDown, 'Datas de promoção', 'Black Friday, Dia dos Animais (4 de outubro) e o fim de mês costumam ter as maiores quedas.'],
          ].map(([Icon, t, x]) => {
            const I = Icon as typeof Truck;
            return (
              <div key={t as string} className="flex gap-3 rounded-2xl bg-white p-3.5">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-mel/25 text-[#a86a06]">
                  <I size={18} />
                </span>
                <div>
                  <p className="text-[15px] font-extrabold text-cacau">{t as string}</p>
                  <p className="mt-0.5 text-[13.5px] font-semibold leading-snug text-cacau/65">{x as string}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Secao>

      <Petiscos pet={pet} perfil={perfil} racaoMes={melhor?.c.mes ?? 0} />
    </main>
  );
}

const x = (m: { x: Racao }) => m.x.nome || 'sua ração';

function Repor({ pet, nome, dura }: { pet: PetItem; nome: string; dura: number }) {
  const hoje = new Date().toISOString().slice(0, 10);
  const [aberto, setAberto] = useLocal<string>(`cdf:aberto:${pet.id}`, hoje);
  const inicio = new Date(`${aberto || hoje}T12:00:00`);
  const fim = new Date(inicio.getTime() + dura * 864e5);
  const aviso = new Date(fim.getTime() - 5 * 864e5);
  const fmt = (dt: Date) => dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' });
  const baixarLembrete = () => {
    const ymd = (dt: Date) => dt.toISOString().slice(0, 10).replace(/-/g, '');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Clube do Focinho//Calculadora//PT',
      'BEGIN:VEVENT',
      `UID:${Date.now()}@clubedofocinho`,
      `DTSTAMP:${ymd(new Date())}T120000Z`,
      `DTSTART;VALUE=DATE:${ymd(aviso)}`,
      `DTEND;VALUE=DATE:${ymd(new Date(aviso.getTime() + 864e5))}`,
      `SUMMARY:Comprar ração ${doPet(pet.data)} (${nome})`,
      `DESCRIPTION:A ração acaba por volta de ${fmt(fim)}. Compare os preços na Calculadora Economia Pet antes de comprar.`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lembrete-racao.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  return (
    <Secao id="repor" n={3} titulo="Quando repor, sem compra de última hora" sub="Compra na correria é sempre a mais cara. Saiba o dia certo de comprar.">
      <div className="card p-4">
        <label className="block">
          <span className="text-[13px] font-extrabold uppercase tracking-wide text-cacau/55">Dia em que abriu o saco</span>
          <input type="date" value={aberto} onChange={(e) => setAberto(e.target.value)} className="mt-1 w-full rounded-xl border-2 border-linha bg-white px-3 py-2.5 text-lg font-bold outline-none focus:border-roxo" />
        </label>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-mel/20 py-3">
            <Bell size={18} className="mx-auto text-[#a86a06]" />
            <p className="mt-1 font-display text-lg font-semibold text-cacau">{fmt(aviso)}</p>
            <p className="text-[12px] font-bold text-cacau/55">comprar o próximo</p>
          </div>
          <div className="rounded-xl bg-areia/70 py-3">
            <Calendar size={18} className="mx-auto text-roxo" />
            <p className="mt-1 font-display text-lg font-semibold text-cacau">{fmt(fim)}</p>
            <p className="text-[12px] font-bold text-cacau/55">a ração acaba</p>
          </div>
        </div>
        <button type="button" onClick={baixarLembrete} className="btn-primary no-print mt-3 w-full !text-[15px]">
          <Bell size={17} /> Colocar lembrete na agenda
        </button>
      </div>
    </Secao>
  );
}

function Petiscos({ pet, perfil, racaoMes }: { pet: PetItem; perfil: Perfil; racaoMes: number }) {
  const r = calcular(perfil);
  const [gasto, setGasto] = useLocal<number>(`cdf:petiscos:${pet.id}`, 0);
  const [outros, setOutros] = useLocal<number>(`cdf:outros:${pet.id}`, 0);
  // Petisco natural de referência: cenoura (cão) ou frango cozido (gato), com preço médio de mercado.
  const cao = perfil.especie === 'cachorro';
  const ref = PETISCOS[perfil.especie][cao ? 0 : 0];
  const kcalPor100 = cao ? 34 : 163;
  const precoKg = cao ? 6 : 22;
  const naturalMes = ((r.petiscoKcal / kcalPor100) * 100 * 30.44 * precoKg) / 1000;
  const total = racaoMes + gasto + outros;
  const num = (s: string) => parseFloat(s.replace(/[^\d,]/g, '').replace(',', '.')) || 0;
  return (
    <Secao id="orcamento" n={5} titulo="Petiscos e orçamento do mês" sub={`Petisco industrializado é onde o dinheiro some sem perceber. Veja quanto custaria a versão natural ${doPet(pet.data)}.`}>
      <div className="card p-4">
        <label className="block">
          <span className="text-[13px] font-extrabold uppercase tracking-wide text-cacau/55">Quanto você gasta com petiscos por mês</span>
          <span className="mt-1 flex items-center gap-1 rounded-xl border-2 border-linha bg-white px-3 py-2.5 text-lg font-bold">
            R$
            <input inputMode="decimal" value={gasto ? String(gasto).replace('.', ',') : ''} onChange={(e) => setGasto(num(e.target.value))} placeholder="0,00" className="w-full bg-transparent outline-none" />
          </span>
        </label>
        <div className="mt-3 rounded-xl bg-verde/10 p-3.5">
          <p className="text-[14px] font-semibold leading-snug text-cacau/80">
            {cao ? 'Cenoura crua em palitos' : 'Frango cozido em pedacinhos'}, dentro do limite de {r.petiscoKcal} kcal por dia, custa cerca de{' '}
            <b className="text-verde">{dinheiro(naturalMes)} por mês</b>
            {gasto > naturalMes ? (
              <>
                . Trocando, sobram <b className="text-verde">{dinheiro((gasto - naturalMes) * 12)} por ano</b>.
              </>
            ) : (
              '.'
            )}
          </p>
          <p className="mt-1 text-[12px] font-semibold text-cacau/50">{ref.dica}</p>
        </div>
        <label className="mt-4 block">
          <span className="text-[13px] font-extrabold uppercase tracking-wide text-cacau/55">Outros gastos fixos (areia, banho, remédio)</span>
          <span className="mt-1 flex items-center gap-1 rounded-xl border-2 border-linha bg-white px-3 py-2.5 text-lg font-bold">
            R$
            <input inputMode="decimal" value={outros ? String(outros).replace('.', ',') : ''} onChange={(e) => setOutros(num(e.target.value))} placeholder="0,00" className="w-full bg-transparent outline-none" />
          </span>
        </label>
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-roxo-escuro px-4 py-3.5 text-white">
          <span className="text-[14px] font-bold text-white/80">Orçamento do mês {doPet(pet.data)}</span>
          <span className="font-display text-2xl font-semibold">{dinheiro(total)}</span>
        </div>
        {racaoMes > 0 && <p className="mt-2 text-[12.5px] font-semibold text-cacau/55">Ração: {dinheiro(racaoMes)} (a opção mais econômica que você colocou).</p>}
      </div>
    </Secao>
  );
}
