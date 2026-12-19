/**
 * Motor do Plano Alimentar Longevidade e da Calculadora Economia Pet.
 *
 * Energia: RER = 70 × peso^0,75 (kcal/dia) e fatores de fase de vida/atividade de uso
 * clínico (NRC 2006; WSAVA Global Nutrition Guidelines). Calorias dos ingredientes: TACO
 * (NEPA/UNICAMP, 4ª ed.) para alimentos cozidos sem sal. Tudo é estimativa de ponto de partida:
 * o ajuste fino vem da pesagem mensal e da avaliação do corpo (escore corporal).
 */
import type { PetData } from './pet';

export type Especie = 'cachorro' | 'gato';
export type Atividade = 'baixa' | 'normal' | 'alta';
export type Corpo = 'magro' | 'ideal' | 'acima' | 'obeso';

export interface Perfil {
  especie: Especie;
  /** kg */
  peso: number;
  idadeMeses: number;
  castrado: boolean;
  atividade: Atividade;
  corpo: Corpo;
  /** Energia metabolizável da ração atual (kcal por kg), lida no rótulo. */
  kcalKg: number;
  refeicoes: number;
}

export const KCAL_PADRAO: Record<Especie, number> = { cachorro: 3600, gato: 3900 };

/** Necessidade de energia em repouso. */
export const rer = (kg: number) => 70 * Math.pow(Math.max(kg, 0.3), 0.75);

export interface Resultado {
  kcal: number;
  fator: number;
  /** Peso usado na conta (no emagrecimento, o peso-alvo). */
  pesoConta: number;
  pesoMeta: number | null;
  gramas: number;
  porRefeicao: number;
  aguaMl: number;
  /** Teto de calorias para petiscos (10% do dia). */
  petiscoKcal: number;
  fase: string;
  porque: string;
}

export function fase(p: Pick<Perfil, 'especie' | 'idadeMeses'>): 'filhote' | 'adulto' | 'idoso' {
  if (p.especie === 'cachorro') return p.idadeMeses < 12 ? 'filhote' : p.idadeMeses >= 84 ? 'idoso' : 'adulto';
  return p.idadeMeses < 12 ? 'filhote' : p.idadeMeses >= 132 ? 'idoso' : 'adulto';
}

export function calcular(p: Perfil): Resultado {
  const f = fase(p);
  const cao = p.especie === 'cachorro';
  let fator: number;
  let porque: string;
  if (f === 'filhote') {
    fator = cao ? (p.idadeMeses < 4 ? 3 : 2) : 2.5;
    porque = cao ? 'Filhote em crescimento: precisa de mais energia por quilo que um adulto.' : 'Filhote de gato em crescimento: gasta muita energia por quilo.';
  } else if (f === 'idoso') {
    fator = cao ? 1.4 : 1.1;
    porque = 'Fase sênior: o metabolismo desacelera e o excesso de comida vira peso nas articulações.';
  } else {
    fator = cao ? (p.castrado ? 1.6 : 1.8) : p.castrado ? 1.2 : 1.4;
    porque = p.castrado ? 'Adulto castrado: gasta cerca de 20% menos energia que um não castrado.' : 'Adulto não castrado: gasto de energia de manutenção.';
  }
  if (f !== 'filhote') {
    if (p.atividade === 'baixa') fator = Math.min(fator, cao ? 1.4 : 1.0);
    if (p.atividade === 'alta') fator = Math.max(fator, cao ? 2.0 : 1.4);
  }

  let pesoConta = p.peso;
  let pesoMeta: number | null = null;
  if (f !== 'filhote' && (p.corpo === 'acima' || p.corpo === 'obeso')) {
    pesoMeta = Math.round(p.peso * (p.corpo === 'obeso' ? 0.85 : 0.9) * 10) / 10;
    pesoConta = pesoMeta;
    fator = cao ? 1.0 : 0.8;
    porque = `Acima do peso: a conta usa o peso-alvo (${fmtKg(pesoMeta)}) para emagrecer devagar e com segurança, cerca de 1% a 2% do peso por semana.`;
  } else if (p.corpo === 'magro') {
    fator += 0.2;
    porque = 'Abaixo do peso: a porção vem um pouco maior para recuperar massa com calma.';
  }

  const kcal = rer(pesoConta) * fator;
  const gramas = (kcal / Math.max(p.kcalKg, 1000)) * 1000;
  return {
    kcal: Math.round(kcal),
    fator,
    pesoConta,
    pesoMeta,
    gramas: Math.round(gramas),
    porRefeicao: Math.round(gramas / Math.max(p.refeicoes, 1)),
    aguaMl: Math.round(p.peso * (cao ? 55 : 45) / 10) * 10,
    petiscoKcal: Math.round(kcal * 0.1),
    fase: f === 'filhote' ? (cao ? 'Filhote' : 'Filhote') : f === 'idoso' ? 'Sênior' : 'Adulto',
    porque,
  };
}

/** Gramas por dia de uma ração específica (cada ração tem kcal/kg diferente). */
export const gramasDaRacao = (kcalDia: number, kcalKg: number) => (kcalDia / Math.max(kcalKg, 1000)) * 1000;

export const fmtKg = (kg: number) => `${kg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`;
export const fmtNum = (n: number, d = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d });

/* ---------------- perfil inicial a partir do cadastro do pet ---------------- */

const PEQUENOS = /shih|york|poodle|lhasa|spitz|lulu|pinscher|malt|pug|chihua|bichon|cavalier|fox|jack|dachs|salsicha/i;
const GRANDES = /golden|labrador|pastor|rottw|husky|boxer|akita|doberman|cane corso|bernese|samoieda|weimar|fila|dogue|são bernardo|galgo|dálmata|chow/i;

export function numeroPeso(s?: string): number | null {
  if (!s) return null;
  const m = /(\d+(?:[.,]\d+)?)/.exec(s);
  if (!m) return null;
  let n = parseFloat(m[1].replace(',', '.'));
  if (/\bg\b|gramas/i.test(s) && n > 50) n /= 1000;
  return n > 0 && n < 120 ? n : null;
}

export function idadeEmMeses(d: PetData): number | null {
  const iso = d.origin === 'adocao' ? d.birthDate : d.date ?? d.birthDate;
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const meses = (Date.now() - t) / (30.44 * 864e5);
  return meses >= 0 && meses < 360 ? Math.round(meses) : null;
}

export function perfilInicial(d: PetData): Perfil {
  const especie: Especie = d.species === 'gato' ? 'gato' : 'cachorro';
  const tam = `${d.extras?.size ?? ''} ${d.breed ?? ''}`;
  const pesoChute = especie === 'gato' ? 4.5 : /pequen|mini/i.test(tam) || PEQUENOS.test(tam) ? 6 : /grande|gigante/i.test(tam) || GRANDES.test(tam) ? 28 : 14;
  return {
    especie,
    peso: numeroPeso(d.extras?.weight) ?? pesoChute,
    idadeMeses: idadeEmMeses(d) ?? 36,
    castrado: true,
    atividade: 'normal',
    corpo: 'ideal',
    kcalKg: KCAL_PADRAO[especie],
    refeicoes: especie === 'gato' ? 3 : 2,
  };
}

/* ---------------- receitas ---------------- */

export interface Ingrediente {
  nome: string;
  /** kcal por 100 g, cozido e sem sal (TACO) */
  kcal: number;
}
const I = {
  frango: { nome: 'Peito de frango cozido, sem pele', kcal: 163 },
  patinho: { nome: 'Patinho moído cozido', kcal: 219 },
  ovo: { nome: 'Ovo cozido', kcal: 146 },
  tilapia: { nome: 'Filé de tilápia cozido', kcal: 128 },
  arroz: { nome: 'Arroz branco cozido', kcal: 128 },
  integral: { nome: 'Arroz integral cozido', kcal: 124 },
  batataDoce: { nome: 'Batata-doce cozida', kcal: 77 },
  cenoura: { nome: 'Cenoura cozida', kcal: 30 },
  abobrinha: { nome: 'Abobrinha cozida', kcal: 15 },
  abobora: { nome: 'Abóbora cabotiá cozida', kcal: 48 },
  vagem: { nome: 'Vagem cozida', kcal: 25 },
} satisfies Record<string, Ingrediente>;

export interface Receita {
  id: string;
  nome: string;
  bom: string;
  partes: { i: Ingrediente; frac: number }[];
}

export const RECEITAS_CAO: Receita[] = [
  { id: 'frango-arroz', nome: 'Frango, arroz e cenoura', bom: 'A clássica: leve, fácil de digerir e aceita por quase todo cão.', partes: [{ i: I.frango, frac: 0.4 }, { i: I.arroz, frac: 0.35 }, { i: I.cenoura, frac: 0.25 }] },
  { id: 'patinho-batata', nome: 'Patinho com batata-doce e abobrinha', bom: 'Mais saborosa, ótima para quem é enjoado para comer.', partes: [{ i: I.patinho, frac: 0.35 }, { i: I.batataDoce, frac: 0.4 }, { i: I.abobrinha, frac: 0.25 }] },
  { id: 'frango-abobora', nome: 'Frango com abóbora e vagem', bom: 'Menos calórica e com mais fibra: a melhor para quem precisa emagrecer.', partes: [{ i: I.frango, frac: 0.45 }, { i: I.abobora, frac: 0.35 }, { i: I.vagem, frac: 0.2 }] },
  { id: 'ovo-integral', nome: 'Ovos com arroz integral e cenoura', bom: 'Opção barata para variar a proteína na semana.', partes: [{ i: I.ovo, frac: 0.3 }, { i: I.integral, frac: 0.45 }, { i: I.cenoura, frac: 0.25 }] },
];

/** Complementos para gatos: no máximo 10% das calorias do dia (gato precisa de ração completa por causa da taurina). */
export const COMPLEMENTOS_GATO: Receita[] = [
  { id: 'frango', nome: 'Frango cozido desfiado', bom: 'O favorito: proteína pura, sem tempero.', partes: [{ i: I.frango, frac: 1 }] },
  { id: 'tilapia', nome: 'Tilápia cozida em lascas', bom: 'Peixe magro, bem cozido e sem espinhas.', partes: [{ i: I.tilapia, frac: 1 }] },
  { id: 'ovo', nome: 'Ovo cozido picadinho', bom: 'Sempre cozido: ovo cru atrapalha a absorção de vitamina B.', partes: [{ i: I.ovo, frac: 1 }] },
];

export const densidade = (r: Receita) => r.partes.reduce((s, x) => s + x.frac * x.i.kcal, 0) / 100; // kcal por grama

export function porcionar(r: Receita, kcal: number) {
  const total = kcal / densidade(r);
  return { total: Math.round(total), itens: r.partes.map((x) => ({ nome: x.i.nome, g: Math.round(total * x.frac) })) };
}

/* ---------------- petiscos naturais ---------------- */

export const PETISCOS: Record<Especie, { nome: string; unidade: string; kcal: number; dica: string }[]> = {
  cachorro: [
    { nome: 'Cenoura crua', unidade: 'palito de 10 g', kcal: 3, dica: 'Crocante, limpa os dentes. Pode congelar para os dias quentes.' },
    { nome: 'Pepino', unidade: 'rodela de 10 g', kcal: 1, dica: 'Praticamente sem calorias: perfeito para quem está de dieta.' },
    { nome: 'Maçã sem sementes', unidade: 'fatia de 15 g', kcal: 8, dica: 'Sempre sem as sementes e sem o miolo.' },
    { nome: 'Melancia sem sementes', unidade: 'cubo de 20 g', kcal: 7, dica: 'Hidrata. Tire as sementes e a casca.' },
    { nome: 'Banana', unidade: 'rodela de 8 g', kcal: 8, dica: 'Doce e calórica: use pouco.' },
    { nome: 'Frango cozido', unidade: 'cubinho de 5 g', kcal: 8, dica: 'O prêmio de treino mais valioso, sem sal.' },
  ],
  gato: [
    { nome: 'Frango cozido', unidade: 'pedacinho de 3 g', kcal: 5, dica: 'Sem sal, sem pele e sem tempero.' },
    { nome: 'Tilápia cozida', unidade: 'lasca de 3 g', kcal: 4, dica: 'Bem cozida e sem espinhas.' },
    { nome: 'Ovo cozido', unidade: 'pedacinho de 5 g', kcal: 7, dica: 'Nunca cru.' },
    { nome: 'Abóbora cozida', unidade: 'colher de chá (5 g)', kcal: 2, dica: 'Fibra que ajuda o intestino e as bolas de pelo.' },
  ],
};

/* ---------------- alimentos proibidos ---------------- */

export interface Proibido {
  nome: string;
  grau: 'grave' | 'evite';
  porque: string;
}

const COMUNS: Proibido[] = [
  { nome: 'Chocolate e cacau', grau: 'grave', porque: 'Teobromina: tremores, arritmia e convulsão. Quanto mais amargo, pior.' },
  { nome: 'Uva e uva-passa', grau: 'grave', porque: 'Pode causar falência dos rins, mesmo em pouca quantidade.' },
  { nome: 'Cebola, alho, cebolinha e alho-poró', grau: 'grave', porque: 'Destroem as células vermelhas do sangue (anemia). Inclui temperos prontos e caldos.' },
  { nome: 'Xilitol (adoçante)', grau: 'grave', porque: 'Chiclete, bala e pasta de amendoim diet: queda brusca de glicose e lesão no fígado.' },
  { nome: 'Remédios de gente', grau: 'grave', porque: 'Paracetamol, ibuprofeno e dipirona sem receita podem matar, principalmente gatos.' },
  { nome: 'Álcool e massa crua com fermento', grau: 'grave', porque: 'Intoxicação alcoólica e estômago dilatado.' },
  { nome: 'Café, chá preto e energético', grau: 'grave', porque: 'Cafeína acelera o coração e causa agitação e tremores.' },
  { nome: 'Ossos cozidos', grau: 'grave', porque: 'Lascam e podem perfurar o intestino.' },
  { nome: 'Comida gordurosa (pele, bacon, fritura, churrasco)', grau: 'evite', porque: 'Causa pancreatite, uma inflamação muito dolorosa.' },
  { nome: 'Leite e derivados', grau: 'evite', porque: 'A maioria dos adultos não digere lactose: diarreia e gases.' },
  { nome: 'Comida temperada e com sal', grau: 'evite', porque: 'Sobrecarrega rins e coração, e esconde cebola e alho.' },
];

export const PROIBIDOS: Record<Especie, Proibido[]> = {
  cachorro: [...COMUNS.slice(0, 4), { nome: 'Macadâmia', grau: 'grave', porque: 'Fraqueza nas patas traseiras, vômito e febre.' }, { nome: 'Caroço e casca de abacate', grau: 'grave', porque: 'Persina e risco de obstrução pelo caroço.' }, ...COMUNS.slice(4)],
  gato: [
    ...COMUNS.slice(0, 5),
    { nome: 'Lírios (a planta)', grau: 'grave', porque: 'Até o pólen ou a água do vaso causam falência dos rins em gatos.' },
    { nome: 'Peixe cru e atum em excesso', grau: 'evite', porque: 'Peixe cru destrói a vitamina B1; atum todo dia desequilibra a dieta.' },
    ...COMUNS.slice(5),
  ],
};

/* ---------------- escore corporal ---------------- */

export const CORPOS: { id: Corpo; nome: string; sinais: string; cintura: number }[] = [
  { id: 'magro', nome: 'Magro', sinais: 'Costelas, coluna e ossos do quadril aparecem de longe. Pouca massa muscular.', cintura: 0.42 },
  { id: 'ideal', nome: 'Ideal', sinais: 'Você sente as costelas com uma camada fina de gordura. Vista de cima, a cintura aparece atrás das costelas.', cintura: 0.62 },
  { id: 'acima', nome: 'Acima do peso', sinais: 'Precisa apertar para sentir as costelas. A cintura quase sumiu.', cintura: 0.86 },
  { id: 'obeso', nome: 'Obeso', sinais: 'Não sente as costelas. Barriga caída e gordura nas costas e na base do rabo.', cintura: 1.08 },
];

/* ---------------- custos (Calculadora) ---------------- */

export interface Racao {
  id: string;
  nome: string;
  preco: number;
  sacoKg: number;
  kcalKg: number;
}

export function custos(r: Racao, kcalDia: number) {
  const g = gramasDaRacao(kcalDia, r.kcalKg);
  const porKg = r.preco / Math.max(r.sacoKg, 0.1);
  const dia = (g / 1000) * porKg;
  return { g: Math.round(g), porKg, dia, mes: dia * 30.44, ano: dia * 365, duraDias: Math.floor((r.sacoKg * 1000) / Math.max(g, 1)) };
}
