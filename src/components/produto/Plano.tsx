'use client';

import { AlertTriangle, Ban, BookOpen, CalendarCheck, Clock, Droplets, Flame, Pencil, Scale, Utensils } from 'lucide-react';
import { useState } from 'react';
import { Cabecalho, PerfilForm, Secao, Silhueta, useLocal, usePerfil, type PetItem } from '@/components/produto/Base';
import {
  calcular,
  COMPLEMENTOS_GATO,
  CORPOS,
  densidade,
  fmtKg,
  fmtNum,
  PETISCOS,
  porcionar,
  PROIBIDOS,
  RECEITAS_CAO,
  type Perfil,
} from '@/lib/nutricao';
import { doPet, g, oPet, petName } from '@/lib/pet';

const HORARIOS: Record<number, string[]> = { 1: ['18h'], 2: ['7h', '19h'], 3: ['7h', '13h', '19h'] };

export function Plano({ token, pets }: { token: string; pets: PetItem[] }) {
  const aptos = pets.filter((p) => !p.data.species || p.data.species === 'cachorro' || p.data.species === 'gato');
  const [atualId, setAtualId] = useState(aptos[0]?.id);
  const atual = aptos.find((p) => p.id === atualId) ?? aptos[0];
  if (!atual)
    return (
      <div className="mx-auto max-w-[480px] px-6 py-20 text-center text-[17px] font-semibold text-cacau/80">
        O Plano Alimentar é feito para cães e gatos. Fale com o nosso suporte que a gente resolve para o seu pet.
      </div>
    );
  return (
    <div className="min-h-dvh bg-creme pb-16">
      <Cabecalho titulo="Plano Alimentar Longevidade" sub="Feito sob medida" pets={aptos} atual={atual} onPet={setAtualId} />
      <Conteudo key={atual.id} token={token} pet={atual} />
    </div>
  );
}

function Conteudo({ token, pet }: { token: string; pet: PetItem }) {
  const { perfil, confirmado, salvar, editar } = usePerfil(token, pet);
  const d = pet.data;
  if (!confirmado)
    return (
      <main className="mx-auto max-w-[680px] px-4 pt-6">
        <PerfilForm pet={d} inicial={perfil} onSalvar={salvar} />
      </main>
    );
  return <PlanoPronto token={token} pet={pet} perfil={perfil} editar={editar} />;
}

function Stat({ icon: Icon, valor, rotulo, cor = 'roxo' }: { icon: typeof Scale; valor: string; rotulo: string; cor?: 'roxo' | 'mel' | 'verde' | 'azul' }) {
  const bg = { roxo: 'bg-roxo text-white', mel: 'bg-mel text-cacau', verde: 'bg-verde text-white', azul: 'bg-[#2f7fb8] text-white' }[cor];
  return (
    <div className="card flex flex-col items-start p-4">
      <span className={`flex h-9 w-9 items-center justify-center rounded-full ${bg}`}>
        <Icon size={18} />
      </span>
      <p className="mt-2 font-display text-[28px] font-semibold leading-none text-cacau">{valor}</p>
      <p className="mt-1 text-[13px] font-bold leading-snug text-cacau/60">{rotulo}</p>
    </div>
  );
}

function PlanoPronto({ token, pet, perfil, editar }: { token: string; pet: PetItem; perfil: Perfil; editar: () => void }) {
  const d = pet.data;
  const r = calcular(perfil);
  const gato = perfil.especie === 'gato';
  const nome = petName(d);
  const horarios = HORARIOS[Math.min(perfil.refeicoes, 3)] ?? HORARIOS[2];
  const semanasMeta = r.pesoMeta ? Math.ceil(Math.log(r.pesoMeta / perfil.peso) / Math.log(0.985)) : 0;
  const nav = [
    ['porcao', 'Porção'],
    ['corpo', 'Corpo'],
    ['proibidos', 'Proibidos'],
    ['rotulo', 'Rótulo'],
    ['receitas', gato ? 'Complementos' : 'Receitas'],
    ['petiscos', 'Petiscos'],
    ['30dias', '30 dias'],
  ];

  return (
    <>
      <nav className="no-print sticky top-0 z-20 border-b border-linha bg-creme/95 backdrop-blur">
        <div className="mx-auto flex max-w-[680px] gap-1.5 overflow-x-auto px-4 py-2.5">
          {nav.map(([id, t]) => (
            <a key={id} href={`#${id}`} className="flex-none rounded-full bg-white px-3.5 py-1.5 text-[13px] font-bold text-roxo shadow-sm">
              {t}
            </a>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-[680px] px-4">
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] font-bold">
          <span className="rounded-full bg-white px-3 py-1.5 text-cacau/75 shadow-sm">{gato ? 'Gato' : 'Cão'}{d.breed ? ` · ${d.breed}` : ''}</span>
          <span className="rounded-full bg-white px-3 py-1.5 text-cacau/75 shadow-sm">{fmtKg(perfil.peso)}</span>
          <span className="rounded-full bg-white px-3 py-1.5 text-cacau/75 shadow-sm">{r.fase}</span>
          <button type="button" onClick={editar} className="no-print ml-auto flex items-center gap-1 rounded-full border-2 border-linha bg-white px-3 py-1 text-roxo">
            <Pencil size={13} /> Ajustar dados
          </button>
        </div>

        <Secao id="porcao" n={1} titulo={`A porção certa ${doPet(d)}`} sub={r.porque}>
          <div className="grid grid-cols-2 gap-3">
            <Stat icon={Utensils} valor={`${r.gramas} g`} rotulo="de ração por dia" />
            <Stat icon={Clock} valor={`${r.porRefeicao} g`} rotulo={`por refeição · ${perfil.refeicoes}x ao dia`} cor="mel" />
            <Stat icon={Flame} valor={`${fmtNum(r.kcal)}`} rotulo="calorias por dia (kcal)" cor="verde" />
            <Stat icon={Droplets} valor={`${fmtNum(r.aguaMl)} ml`} rotulo="de água por dia, em média" cor="azul" />
          </div>

          <div className="card mt-3 p-4">
            <p className="text-[13px] font-extrabold uppercase tracking-[0.12em] text-roxo">Rotina de cada dia</p>
            <div className="mt-3 flex gap-2">
              {horarios.map((h) => (
                <div key={h} className="flex-1 rounded-xl bg-areia/70 py-3 text-center">
                  <p className="font-display text-xl font-semibold text-cacau">{h}</p>
                  <p className="text-[13px] font-bold text-cacau/60">{r.porRefeicao} g</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[14px] font-semibold leading-relaxed text-cacau/75">
              Pese a porção na balança de cozinha <b>uma vez</b> e marque o nível no pote medidor: daí em diante é só encher até a marca. Retire o que sobrar
              depois de 20 minutos{gato ? ' (para gatos, pode deixar a porção do dia dividida em potinhos pequenos)' : ''}.
            </p>
          </div>

          {r.pesoMeta && (
            <div className="mt-3 rounded-2xl border-2 border-mel/50 bg-mel/15 p-4">
              <p className="font-display text-lg font-semibold text-cacau">
                Meta: de {fmtKg(perfil.peso)} para {fmtKg(r.pesoMeta)}
              </p>
              <p className="mt-1 text-[14px] font-semibold leading-relaxed text-cacau/75">
                No ritmo seguro (cerca de 1,5% do peso por semana), {nome === 'seu pet' ? 'ele chega lá' : `${oPet(d)} chega lá`} em aproximadamente{' '}
                <b>{semanasMeta} semanas</b>. Um estudo que acompanhou cães durante a vida toda mostrou que os mantidos no peso certo viveram, em média,{' '}
                <b>quase 2 anos a mais</b> (Kealy et al., 2002).
              </p>
            </div>
          )}
          <p className="mt-3 text-[13px] font-semibold text-cacau/55">
            Conta feita com a ração de {fmtNum(perfil.kcalKg)} kcal/kg. Trocou de ração? Toque em “Ajustar dados” e coloque o número do novo saco.
          </p>
        </Secao>

        <Secao id="corpo" n={2} titulo="O termômetro do peso: o corpo" sub="A balança engana pouco, mas as mãos enganam menos. Faça o teste uma vez por mês.">
          <div className="grid grid-cols-4 gap-2">
            {CORPOS.map((c) => (
              <div key={c.id} className={`rounded-2xl border-2 p-2 text-center ${c.id === perfil.corpo ? 'border-roxo bg-white' : 'border-transparent bg-white/60'}`}>
                <div className="mx-auto h-20 w-14">
                  <Silhueta cintura={c.cintura} gato={gato} ativo={c.id === 'ideal'} />
                </div>
                <p className={`text-[12px] font-extrabold leading-tight ${c.id === 'ideal' ? 'text-verde' : 'text-cacau/70'}`}>{c.nome}</p>
                {c.id === perfil.corpo && <p className="mt-0.5 text-[10.5px] font-extrabold uppercase text-roxo">{nome === 'seu pet' ? 'hoje' : `${nome} hoje`}</p>}
              </div>
            ))}
          </div>
          <ol className="card mt-3 space-y-3 p-4 text-[15px] font-semibold leading-snug text-cacau/80">
            <li>
              <b className="text-roxo">1. Costelas:</b> passe os dedos de leve. No peso ideal você sente cada costela, como o dorso da sua mão.
            </li>
            <li>
              <b className="text-roxo">2. Cintura:</b> olhando de cima, deve aparecer uma curva depois das costelas.
            </li>
            <li>
              <b className="text-roxo">3. Barriga:</b> de lado, a barriga sobe em direção às patas de trás, sem pender.
            </li>
          </ol>
        </Secao>

        <Secao id="proibidos" n={3} titulo="Nunca no pote" sub={`A lista do que pode intoxicar ${oPet(d)}. Salve em PDF e cole na geladeira: a maioria dos acidentes vem de visita ou criança oferecendo.`}>
          <div className="grid gap-2 sm:grid-cols-2">
            {PROIBIDOS[perfil.especie].map((p) => (
              <div key={p.nome} className={`rounded-2xl border-l-4 bg-white p-3.5 ${p.grau === 'grave' ? 'border-[#d8342c]' : 'border-mel'}`}>
                <div className="flex items-center gap-2">
                  {p.grau === 'grave' ? <Ban size={17} className="flex-none text-[#d8342c]" /> : <AlertTriangle size={17} className="flex-none text-[#c9820a]" />}
                  <p className="text-[15px] font-extrabold text-cacau">{p.nome}</p>
                </div>
                <p className="mt-1 text-[13.5px] font-semibold leading-snug text-cacau/65">{p.porque}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-2xl bg-[#d8342c]/10 p-3.5 text-[14px] font-bold leading-snug text-[#a3241e]">
            Comeu algo da lista? Não espere sintomas e não provoque vômito por conta própria: ligue para o veterinário ou vá a um pronto-atendimento com a embalagem do que foi ingerido.
          </p>
        </Secao>

        <Secao id="rotulo" n={4} titulo="Leia qualquer rótulo em 30 segundos" sub="O que olhar no saco antes de colocar no carrinho.">
          <div className="space-y-2">
            {[
              ['“Alimento completo”', 'Tem que estar escrito na frente do saco. “Complementar” ou “petisco” não serve como refeição.'],
              ['1º ingrediente', 'O melhor sinal é uma carne com nome (frango, carne bovina, peixe) no começo da lista. Os ingredientes vêm do que tem mais para o que tem menos.'],
              ['Proteína bruta', gato ? 'Para gatos adultos, rações boas costumam passar de 30%.' : 'Para cães adultos, rações boas costumam ficar acima de 22%.'],
              ['Energia metabolizável', 'É o número de kcal/kg. É ele que define quantos gramas servir: quanto mais calórica a ração, menor a porção.'],
              ['Tabela do fabricante', 'É uma média para milhões de pets. Use como ponto de partida e fique com a porção deste plano.'],
              ['Depois de aberto', 'Guarde no saco original, dentro de um pote fechado, e use em até 6 semanas: a gordura oxida e perde vitaminas.'],
            ].map(([t, x], i) => (
              <div key={t} className="flex gap-3 rounded-2xl bg-white p-3.5">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-mel font-display text-sm font-semibold text-cacau">{i + 1}</span>
                <div>
                  <p className="text-[15px] font-extrabold text-cacau">{t}</p>
                  <p className="mt-0.5 text-[14px] font-semibold leading-snug text-cacau/65">{x}</p>
                </div>
              </div>
            ))}
          </div>
        </Secao>

        {gato ? <ComplementosGato kcal={r.petiscoKcal} pet={pet} /> : <Receitas kcal={r.kcal} gramasRacao={r.gramas} pet={pet} />}

        <Secao id="petiscos" n={6} titulo="Petiscos naturais sem estourar a dieta" sub={`Petisco é no máximo 10% do dia: para ${nome === 'seu pet' ? 'o seu pet' : nome}, até ${r.petiscoKcal} kcal. Escolha um por dia na tabela.`}>
          <div className="overflow-hidden rounded-2xl bg-white">
            {PETISCOS[perfil.especie].map((p, i) => (
              <div key={p.nome} className={`flex items-center gap-3 p-3.5 ${i ? 'border-t border-linha' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-extrabold text-cacau">{p.nome}</p>
                  <p className="text-[13px] font-semibold leading-snug text-cacau/60">{p.dica}</p>
                </div>
                <div className="flex-none rounded-xl bg-verde/10 px-3 py-2 text-center">
                  <p className="font-display text-xl font-semibold leading-none text-verde">até {Math.max(1, Math.floor(r.petiscoKcal / p.kcal))}</p>
                  <p className="mt-0.5 text-[11px] font-bold leading-tight text-verde/80">{p.unidade}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[13px] font-semibold text-cacau/55">Deu petisco caprichado no dia? Tire o equivalente da ração da noite.</p>
        </Secao>

        <Trinta token={token} pet={pet} gato={gato} />

        <Secao id="alerta" titulo="Quando ligar para o veterinário" sub="Mudança na comida pode revelar algo que já estava acontecendo.">
          <ul className="grid gap-2 sm:grid-cols-2">
            {[
              'Vômito ou diarreia por mais de 24 horas',
              gato ? 'Gato sem comer por mais de 24 horas' : 'Recusa total da comida por mais de 2 dias',
              'Muita sede ou xixi em excesso de repente',
              'Perda de peso sem estar de dieta',
              'Barriga inchada e dura, com tentativa de vomitar sem sair nada',
              'Fraqueza, gengiva pálida ou amarelada',
            ].map((t) => (
              <li key={t} className="flex gap-2 rounded-xl bg-white p-3 text-[14px] font-bold leading-snug text-cacau/80">
                <AlertTriangle size={16} className="mt-0.5 flex-none text-[#d8342c]" />
                {t}
              </li>
            ))}
          </ul>
        </Secao>

        <Secao id="fontes" titulo="Base científica" sub="As contas e recomendações deste plano seguem estas referências.">
          <ul className="space-y-1.5 text-[13px] font-semibold leading-snug text-cacau/65">
            <li>National Research Council. Nutrient Requirements of Dogs and Cats. Washington: National Academies Press, 2006.</li>
            <li>WSAVA Global Nutrition Committee. Global Nutrition Guidelines e Ferramentas de Avaliação Nutricional, 2011.</li>
            <li>FEDIAF. Nutritional Guidelines for Complete and Complementary Pet Food for Cats and Dogs, 2021.</li>
            <li>Kealy RD et al. Effects of diet restriction on life span and age-related changes in dogs. JAVMA, 2002;220(9):1315-1320.</li>
            <li>Laflamme D. Development and validation of a body condition score system for dogs. Canine Practice, 1997;22:10-15.</li>
            <li>ASPCA Animal Poison Control Center. People Foods to Avoid Feeding Your Pets.</li>
            <li>NEPA/UNICAMP. Tabela Brasileira de Composição de Alimentos (TACO), 4ª ed., 2011.</li>
            <li>MAPA. Instrução Normativa nº 30/2009: rotulagem de alimentos para animais de companhia.</li>
          </ul>
          <p className="mt-4 rounded-2xl bg-areia/70 p-3.5 text-[12.5px] font-semibold leading-snug text-cacau/60">
            Este plano é um guia educativo de alimentação e não substitui a consulta veterinária. Pets com doença renal, diabetes, alergia alimentar ou em tratamento
            devem ter a dieta definida pelo veterinário.
          </p>
        </Secao>
      </main>
    </>
  );
}

function Receitas({ kcal, gramasRacao, pet }: { kcal: number; gramasRacao: number; pet: PetItem }) {
  const [rid, setRid] = useState(RECEITAS_CAO[0].id);
  const [pct, setPct] = useState(25);
  const r = RECEITAS_CAO.find((x) => x.id === rid) ?? RECEITAS_CAO[0];
  const kcalCaseira = (kcal * pct) / 100;
  const dia = porcionar(r, kcalCaseira);
  const semana = porcionar(r, kcalCaseira * 7);
  const racao = Math.round((gramasRacao * (100 - pct)) / 100);
  const d = pet.data;
  return (
    <Secao id="receitas" n={5} titulo="Comida caseira na medida certa" sub={`Receitas simples com as quantidades já calculadas para ${oPet(d)}. Escolha quanto do dia vai ser comida caseira.`}>
      <div className="card p-4">
        <p className="text-[13px] font-extrabold uppercase tracking-[0.12em] text-roxo">Quanto do dia em comida caseira?</p>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[10, 25, 50, 100].map((v) => (
            <button key={v} type="button" onClick={() => setPct(v)} className={`rounded-xl border-2 py-2 font-display text-lg font-semibold ${pct === v ? 'border-roxo bg-roxo text-white' : 'border-linha bg-white text-cacau'}`}>
              {v}%
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-stretch gap-2 text-center">
          <div className="flex-1 rounded-xl bg-areia/70 p-3">
            <p className="font-display text-2xl font-semibold text-cacau">{racao} g</p>
            <p className="text-[12px] font-bold text-cacau/60">de ração</p>
          </div>
          <div className="flex items-center font-display text-2xl text-cacau/40">+</div>
          <div className="flex-1 rounded-xl bg-mel/25 p-3">
            <p className="font-display text-2xl font-semibold text-cacau">{dia.total} g</p>
            <p className="text-[12px] font-bold text-cacau/60">de comida caseira</p>
          </div>
        </div>
        {pct > 25 && (
          <p className="mt-3 rounded-xl bg-[#d8342c]/10 p-3 text-[13.5px] font-bold leading-snug text-[#a3241e]">
            Acima de 25% do dia, a comida caseira precisa de um suplemento de cálcio e vitaminas indicado pelo veterinário. Sem ele, a dieta fica sem cálcio e o
            problema aparece nos ossos meses depois. Leve esta página na consulta: as quantidades já estão prontas.
          </p>
        )}
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {RECEITAS_CAO.map((x) => (
          <button key={x.id} type="button" onClick={() => setRid(x.id)} className={`flex-none rounded-full px-4 py-2 text-[13.5px] font-bold ${x.id === rid ? 'bg-roxo text-white' : 'bg-white text-cacau/75'}`}>
            {x.nome}
          </button>
        ))}
      </div>

      <div className="card mt-3 overflow-hidden">
        <div className="bg-roxo-escuro px-4 py-3 text-white">
          <p className="font-display text-xl font-semibold">{r.nome}</p>
          <p className="text-[13.5px] font-semibold text-white/75">{r.bom}</p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-linha">
          <div className="p-4">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-roxo">Por dia</p>
            {dia.itens.map((i) => (
              <p key={i.nome} className="mt-2 text-[14px] font-semibold leading-snug text-cacau/80">
                <b className="text-cacau">{i.g} g</b> · {i.nome}
              </p>
            ))}
          </div>
          <div className="bg-areia/40 p-4">
            <p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-roxo">Para 7 dias (congelar)</p>
            {semana.itens.map((i) => (
              <p key={i.nome} className="mt-2 text-[14px] font-semibold leading-snug text-cacau/80">
                <b className="text-cacau">{i.g >= 1000 ? `${fmtNum(i.g / 1000, 1)} kg` : `${i.g} g`}</b> · {i.nome.split(',')[0]}
              </p>
            ))}
          </div>
        </div>
        <p className="border-t border-linha px-4 py-2.5 text-[12.5px] font-semibold text-cacau/55">
          {fmtNum(densidade(r) * 100)} kcal a cada 100 g da mistura pronta.
        </p>
      </div>

      <ol className="mt-3 space-y-2 text-[14.5px] font-semibold leading-snug text-cacau/80">
        {[
          'Cozinhe tudo só em água: sem sal, óleo, cebola, alho ou tempero pronto.',
          'Tire pele, gordura aparente e qualquer osso. Deixe esfriar.',
          'Pique em pedaços do tamanho da boca dele e misture bem.',
          'Pese a porção de cada dia em potinhos: 3 na geladeira (até 3 dias) e o resto no congelador (até 2 meses).',
          'Descongele na geladeira de um dia para o outro e sirva em temperatura ambiente.',
          'Na primeira semana, comece com metade da quantidade para o intestino se acostumar.',
        ].map((t, i) => (
          <li key={t} className="flex gap-3 rounded-xl bg-white p-3">
            <span className="font-display text-lg font-semibold text-mel">{i + 1}</span>
            {t}
          </li>
        ))}
      </ol>
    </Secao>
  );
}

function ComplementosGato({ kcal, pet }: { kcal: number; pet: PetItem }) {
  return (
    <Secao
      id="receitas"
      n={5}
      titulo="Complementos caseiros seguros"
      sub={`Gato precisa de ração completa todo dia (por causa da taurina e de outros nutrientes que ele não produz). Comida caseira entra como complemento, até ${kcal} kcal por dia para ${oPet(pet.data)}.`}
    >
      <div className="grid gap-3">
        {COMPLEMENTOS_GATO.map((r) => {
          const g = porcionar(r, kcal);
          return (
            <div key={r.id} className="card flex items-center gap-4 p-4">
              <div className="flex-none rounded-2xl bg-mel/25 px-3 py-2 text-center">
                <p className="font-display text-2xl font-semibold leading-none text-cacau">{g.total} g</p>
                <p className="mt-0.5 text-[11px] font-bold text-cacau/60">por dia, no máximo</p>
              </div>
              <div>
                <p className="text-[15.5px] font-extrabold text-cacau">{r.nome}</p>
                <p className="text-[13.5px] font-semibold leading-snug text-cacau/65">{r.bom}</p>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[13.5px] font-semibold leading-snug text-cacau/65">
        Cozinhe sem sal e sem tempero, desfie bem e sirva morno. Num dia com complemento, mantenha a ração normal: a quantidade acima já cabe nos 10% do dia.
      </p>
    </Secao>
  );
}

const SEMANAS = (gato: boolean) => [
  {
    t: 'Semana 1 · Medir',
    itens: ['Pesar e anotar o peso de hoje', 'Marcar a porção no pote medidor', 'Tirar petiscos industrializados de casa', gato ? 'Espalhar potes de água pela casa' : 'Lavar o pote de água todo dia'],
  },
  {
    t: 'Semana 2 · Rotina',
    itens: ['Servir sempre nos mesmos horários', 'Retirar a sobra depois de 20 minutos', gato ? 'Brincar 10 minutos antes de comer' : 'Passeio antes da refeição principal', 'Combinar com a família: só um dá comida'],
  },
  {
    t: 'Semana 3 · Variar',
    itens: [gato ? 'Testar um complemento caseiro da lista' : 'Preparar a primeira receita caseira', 'Trocar o petisco por um natural da tabela', 'Conferir a lista de proibidos com a família', 'Fazer o teste das costelas'],
  },
  {
    t: 'Semana 4 · Ajustar',
    itens: ['Pesar de novo e comparar', 'Engordou? Tire 10% da porção', 'Emagreceu demais? Some 10%', 'Repetir o teste do corpo no mês que vem'],
  },
];

function Trinta({ pet, gato }: { token: string; pet: PetItem; gato: boolean }) {
  const semanas = SEMANAS(gato);
  const total = semanas.reduce((s, w) => s + w.itens.length, 0);
  const [feito, setFeito] = useLocal<string[]>(`cdf:plano30:${pet.id}`, []);
  const pct = Math.round((feito.length / total) * 100);
  const toggle = (k: string) => setFeito(feito.includes(k) ? feito.filter((x) => x !== k) : [...feito, k]);
  return (
    <Secao id="30dias" n={7} titulo="Plano de 30 dias" sub={`Uma mudança por semana: é assim que o hábito fica. Marque o que já fez ${g(pet.data, 'por ele', 'por ela')}.`}>
      <div className="card mb-3 flex items-center gap-4 p-4">
        <div className="relative h-16 w-16 flex-none">
          <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#eadbc8" strokeWidth="4" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#2f9e5b" strokeWidth="4" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} strokeLinecap="round" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-base font-semibold text-cacau">{pct}%</span>
        </div>
        <div>
          <p className="flex items-center gap-1.5 font-display text-lg font-semibold text-cacau">
            <CalendarCheck size={18} className="text-verde" /> {feito.length} de {total} passos
          </p>
          <p className="text-[13.5px] font-semibold text-cacau/60">O progresso fica salvo neste aparelho.</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {semanas.map((w) => (
          <div key={w.t} className="card p-4">
            <p className="font-display text-[17px] font-semibold text-roxo">{w.t}</p>
            <div className="mt-2 space-y-1.5">
              {w.itens.map((it) => {
                const k = `${w.t}|${it}`;
                const ok = feito.includes(k);
                return (
                  <button key={k} type="button" onClick={() => toggle(k)} className="flex w-full items-start gap-2.5 text-left">
                    <span className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border-2 ${ok ? 'border-verde bg-verde text-white' : 'border-linha bg-white'}`}>
                      {ok && (
                        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
                          <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    <span className={`text-[14px] font-semibold leading-snug ${ok ? 'text-cacau/45 line-through' : 'text-cacau/85'}`}>{it}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-cacau/55">
        <BookOpen size={15} /> Dica: salve esta página em PDF e imprima a lista de proibidos e o plano de 30 dias.
      </p>
    </Secao>
  );
}
