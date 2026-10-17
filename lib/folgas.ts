import { FUNCOES, type Funcao } from "@/lib/colaborador";
import type { Configuracao, DiaSemana } from "@/lib/configuracao";

export const DIAS_UTEIS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;

export type DiaUtil = (typeof DIAS_UTEIS)[number];

export type PessoaEscala = {
  id: string;
  nome: string;
  funcao: Funcao;
};

export type HistoricoFolga = Partial<Record<string, readonly DiaSemana[]>>;

export type ResultadoFolgas = {
  folgas: Record<string, DiaUtil | null>;
  avisos: string[];
};

type Uso = Record<DiaUtil, Record<Funcao, number>>;
type Atribuicao = Record<string, DiaUtil | null>;

const PESO_META = 12;
const PESO_REPETICAO = 36;
const PESO_JUSTICA = 6;
const PENALIDADE_SEM_FOLGA = 1000;

export function isDiaUtil(dia: string): dia is DiaUtil {
  return (DIAS_UTEIS as readonly string[]).includes(dia);
}

export function montarFolgas(input: {
  pessoas: PessoaEscala[];
  diasPrioridade: readonly DiaSemana[];
  minimos: Pick<Configuracao, "minimoCaixas" | "minimoMotoristas" | "minimoAtendentes">;
  historico: HistoricoFolga;
}): ResultadoFolgas {
  const maxOff = maximoDeFolgas(input.pessoas, input.minimos);
  const ativas = input.pessoas.filter((pessoa) => maxOff[pessoa.funcao] > 0);
  const bloqueadas = input.pessoas.filter((pessoa) => maxOff[pessoa.funcao] <= 0);
  const prioridade = DIAS_UTEIS.filter((dia) => input.diasPrioridade.includes(dia));
  const rodada = Math.max(0, ...input.pessoas.map((pessoa) => anteriores(input.historico, pessoa.id).length));
  const metas = calcularMetas(ativas.length, prioridade, Object.values(maxOff).reduce((soma, valor) => soma + valor, 0), rodada);

  const folgas = distribuir(ativas, maxOff, metas, input.historico, rodada);
  const avisos = montarAvisos(bloqueadas, ativas, folgas);

  for (const pessoa of bloqueadas) folgas[pessoa.id] = null;

  return { folgas, avisos };
}

function distribuir(
  ativas: PessoaEscala[],
  maxOff: Record<Funcao, number>,
  metas: Record<DiaUtil, number>,
  historico: HistoricoFolga,
  rodada: number,
): Atribuicao {
  const atribuicao: Atribuicao = {};
  const uso = usoVazio();
  const ordem = [...ativas].sort((a, b) => {
    if (maxOff[a.funcao] !== maxOff[b.funcao]) return maxOff[a.funcao] - maxOff[b.funcao];
    return a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);
  });

  for (const pessoa of ordem) {
    const dia = escolher(pessoa, uso, maxOff, metas, historico, rodada, true) ?? escolher(pessoa, uso, maxOff, metas, historico, rodada, false);
    atribuicao[pessoa.id] = dia;
    if (dia) uso[dia][pessoa.funcao] += 1;
  }

  return otimizar(atribuicao, ativas, maxOff, metas, historico);
}

function escolher(
  pessoa: PessoaEscala,
  uso: Uso,
  maxOff: Record<Funcao, number>,
  metas: Record<DiaUtil, number>,
  historico: HistoricoFolga,
  rodada: number,
  evitarRepeticao: boolean,
): DiaUtil | null {
  const passadas = anteriores(historico, pessoa.id);
  const ultimo = passadas.at(-1) ?? null;
  let melhor: { dia: DiaUtil; nota: number; ordem: number } | null = null;

  for (const dia of DIAS_UTEIS) {
    if (uso[dia][pessoa.funcao] >= maxOff[pessoa.funcao]) continue;
    if (evitarRepeticao && dia === ultimo) continue;

    const ocupado = totalNoDia(uso, dia);
    const falta = metas[dia] - ocupado;
    const vezes = passadas.filter((item) => item === dia).length;
    let nota = vezes * 10 + ocupado;
    if (falta > 0) nota -= 100 + falta;
    else nota += (ocupado - metas[dia]) * 20;

    const ordem = (DIAS_UTEIS.indexOf(dia) - (rodada % DIAS_UTEIS.length) + DIAS_UTEIS.length) % DIAS_UTEIS.length;
    if (!melhor || nota < melhor.nota || (nota === melhor.nota && ordem < melhor.ordem)) {
      melhor = { dia, nota, ordem };
    }
  }

  return melhor?.dia ?? null;
}

function otimizar(
  inicial: Atribuicao,
  ativas: PessoaEscala[],
  maxOff: Record<Funcao, number>,
  metas: Record<DiaUtil, number>,
  historico: HistoricoFolga,
): Atribuicao {
  const pessoas = [...ativas].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id));
  let atual = { ...inicial };

  for (let volta = 0; volta < 80; volta += 1) {
    const base = pontuar(atual, pessoas, metas, historico);
    let melhorDelta = 0;
    let melhor: Atribuicao | null = null;

    for (const pessoa of pessoas) {
      for (const dia of DIAS_UTEIS) {
        if (atual[pessoa.id] === dia || !cabe(atual, pessoa, dia, pessoas, maxOff)) continue;
        const proxima = { ...atual, [pessoa.id]: dia };
        const delta = pontuar(proxima, pessoas, metas, historico) - base;
        if (delta < melhorDelta) {
          melhorDelta = delta;
          melhor = proxima;
        }
      }
    }

    for (let i = 0; i < pessoas.length; i += 1) {
      for (let j = i + 1; j < pessoas.length; j += 1) {
        const primeira = pessoas[i];
        const segunda = pessoas[j];
        const diaA = atual[primeira.id];
        const diaB = atual[segunda.id];
        if (!diaA || !diaB || diaA === diaB || !cabeTroca(atual, primeira, segunda, pessoas, maxOff)) continue;
        const proxima = { ...atual, [primeira.id]: diaB, [segunda.id]: diaA };
        const delta = pontuar(proxima, pessoas, metas, historico) - base;
        if (delta < melhorDelta) {
          melhorDelta = delta;
          melhor = proxima;
        }
      }
    }

    if (!melhor) break;
    atual = melhor;
  }

  return atual;
}

function pontuar(atribuicao: Atribuicao, pessoas: PessoaEscala[], metas: Record<DiaUtil, number>, historico: HistoricoFolga) {
  const uso = usoVazio();
  for (const pessoa of pessoas) {
    const dia = atribuicao[pessoa.id];
    if (dia) uso[dia][pessoa.funcao] += 1;
  }

  let nota = 0;
  const total = pessoas.length;

  for (const dia of DIAS_UTEIS) {
    const diff = totalNoDia(uso, dia) - metas[dia];
    nota += diff * diff * PESO_META;
  }

  for (const pessoa of pessoas) {
    const dia = atribuicao[pessoa.id];
    if (!dia) {
      nota += PENALIDADE_SEM_FOLGA;
      continue;
    }

    const passadas = anteriores(historico, pessoa.id);
    if (passadas.at(-1) === dia) nota += PESO_REPETICAO;

    const semanas = passadas.length + 1;
    const ideal = total === 0 ? 0 : (metas[dia] / total) * semanas;
    const erro = passadas.filter((item) => item === dia).length + 1 - ideal;
    nota += erro * erro * PESO_JUSTICA;
  }

  return nota;
}

function cabe(
  atribuicao: Atribuicao,
  pessoa: PessoaEscala,
  dia: DiaUtil,
  pessoas: PessoaEscala[],
  maxOff: Record<Funcao, number>,
) {
  const uso = contar(atribuicao, pessoas);
  const atual = atribuicao[pessoa.id];
  if (atual) uso[atual][pessoa.funcao] -= 1;
  return uso[dia][pessoa.funcao] < maxOff[pessoa.funcao];
}

function cabeTroca(
  atribuicao: Atribuicao,
  primeira: PessoaEscala,
  segunda: PessoaEscala,
  pessoas: PessoaEscala[],
  maxOff: Record<Funcao, number>,
) {
  const diaA = atribuicao[primeira.id];
  const diaB = atribuicao[segunda.id];
  if (!diaA || !diaB) return false;

  const uso = contar(atribuicao, pessoas);
  uso[diaA][primeira.funcao] -= 1;
  uso[diaB][segunda.funcao] -= 1;
  return uso[diaB][primeira.funcao] < maxOff[primeira.funcao] && uso[diaA][segunda.funcao] < maxOff[segunda.funcao];
}

function contar(atribuicao: Atribuicao, pessoas: PessoaEscala[]) {
  const uso = usoVazio();
  for (const pessoa of pessoas) {
    const dia = atribuicao[pessoa.id];
    if (dia) uso[dia][pessoa.funcao] += 1;
  }
  return uso;
}

function calcularMetas(total: number, prioridade: DiaUtil[], capacidade: number, rodada: number): Record<DiaUtil, number> {
  const metas = usoZero();
  if (total <= 0 || capacidade <= 0) return metas;

  const limite = Math.min(capacidade, total);

  if (prioridade.length === 0) {
    let cursor = rodada % DIAS_UTEIS.length;
    let restante = total;
    let voltas = 0;
    while (restante > 0 && voltas < DIAS_UTEIS.length * limite + DIAS_UTEIS.length) {
      const dia = DIAS_UTEIS[cursor % DIAS_UTEIS.length];
      cursor += 1;
      voltas += 1;
      if (metas[dia] >= limite) continue;
      metas[dia] += 1;
      restante -= 1;
    }
    return metas;
  }

  let restante = total;
  if (total >= DIAS_UTEIS.length) {
    for (const dia of DIAS_UTEIS) {
      if (restante <= 0 || metas[dia] >= limite) break;
      metas[dia] += 1;
      restante -= 1;
    }
  }

  let guard = 0;
  while (restante > 0 && guard < 1000) {
    guard += 1;
    const prioridadeAberta = prioridade.some((dia) => metas[dia] < limite);
    const destinos = (prioridadeAberta ? prioridade : DIAS_UTEIS)
      .filter((dia) => metas[dia] < limite)
      .sort((a, b) => metas[a] - metas[b] || DIAS_UTEIS.indexOf(a) - DIAS_UTEIS.indexOf(b));

    if (destinos.length === 0) break;
    metas[destinos[0]] += 1;
    restante -= 1;
  }

  return metas;
}

function maximoDeFolgas(
  pessoas: PessoaEscala[],
  minimos: Pick<Configuracao, "minimoCaixas" | "minimoMotoristas" | "minimoAtendentes">,
): Record<Funcao, number> {
  const minimo: Record<Funcao, number> = {
    Caixa: minimos.minimoCaixas ?? 0,
    Motorista: minimos.minimoMotoristas ?? 0,
    Atendente: minimos.minimoAtendentes ?? 0,
  };
  const totais: Record<Funcao, number> = { Caixa: 0, Atendente: 0, Motorista: 0 };
  for (const pessoa of pessoas) totais[pessoa.funcao] += 1;

  return {
    Caixa: Math.max(0, totais.Caixa - Math.max(0, minimo.Caixa)),
    Atendente: Math.max(0, totais.Atendente - Math.max(0, minimo.Atendente)),
    Motorista: Math.max(0, totais.Motorista - Math.max(0, minimo.Motorista)),
  };
}

function montarAvisos(bloqueadas: PessoaEscala[], ativas: PessoaEscala[], folgas: Atribuicao) {
  const avisos: string[] = [];
  const rotulo: Record<Funcao, string> = { Caixa: "caixas", Motorista: "motoristas", Atendente: "atendentes" };

  for (const funcao of FUNCOES) {
    const nomes = bloqueadas
      .filter((pessoa) => pessoa.funcao === funcao)
      .map((pessoa) => pessoa.nome)
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
    if (nomes.length === 0) continue;
    const verbo = nomes.length > 1 ? "têm" : "tem";
    avisos.push(
      `${juntar(nomes)} não ${verbo} folga de segunda a sábado: o mínimo de ${rotulo[funcao]} pede a equipe inteira nesses dias.`,
    );
  }

  const semDia = ativas
    .filter((pessoa) => !folgas[pessoa.id])
    .map((pessoa) => pessoa.nome)
    .sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (semDia.length > 0) {
    avisos.push(`Não sobrou um dia de folga, dentro do mínimo de cada função, para ${juntar(semDia)}.`);
  }

  return avisos;
}

function anteriores(historico: HistoricoFolga, id: string): DiaUtil[] {
  return (historico[id] ?? []).filter(isDiaUtil);
}

function totalNoDia(uso: Uso, dia: DiaUtil) {
  return FUNCOES.reduce((soma, funcao) => soma + uso[dia][funcao], 0);
}

function usoVazio(): Uso {
  const uso = {} as Uso;
  for (const dia of DIAS_UTEIS) uso[dia] = { Caixa: 0, Atendente: 0, Motorista: 0 };
  return uso;
}

function usoZero(): Record<DiaUtil, number> {
  return { Segunda: 0, Terça: 0, Quarta: 0, Quinta: 0, Sexta: 0, Sábado: 0 };
}

function juntar(nomes: string[]) {
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}
