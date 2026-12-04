import { FUNCOES, type Funcao } from "@/lib/colaborador";
import type { Configuracao, DiaSemana } from "@/lib/configuracao";
import { DIAS_UTEIS, type DiaUtil, type PessoaEscala } from "@/lib/folgas";

const ORDEM_INTERNA: readonly DiaUtil[] = ["Terça", "Segunda", "Quarta", "Quinta", "Sexta", "Sábado"];

export type Ciclo = {
  tamanho: number;
  folgas: Record<string, DiaUtil[]>;
  avisos: string[];
  ok: boolean;
};

export type Rotinas = {
  tamanho: number;
  tamanhoExterno: number;
  folgas: Record<string, DiaUtil[]>;
  avisos: string[];
  ok: boolean;
  erro?: string;
};

export function montarCiclo(input: {
  pessoas: PessoaEscala[];
  diasPrioridade: readonly DiaSemana[];
  minimos: Pick<Configuracao, "minimoCaixas" | "minimoMotoristas" | "minimoAtendentes">;
  variante?: number;
  fixas?: Record<string, DiaUtil>;
}): Ciclo {
  const variante = input.variante ?? 0;
  const fixas = input.fixas ?? {};
  const maxOff = maximoDeFolgas(input.pessoas, input.minimos);
  const ativas = [...input.pessoas]
    .filter((pessoa) => maxOff[pessoa.funcao] > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id));
  const bloqueadas = input.pessoas.filter((pessoa) => maxOff[pessoa.funcao] <= 0);
  const avisos = avisosDeBloqueio(bloqueadas);
  const total = ativas.length;
  const avisoFixas = avisoDasFixas(input.pessoas, ativas, fixas, maxOff);

  if (avisoFixas) {
    avisos.push(avisoFixas);
    return { tamanho: 0, folgas: {}, avisos, ok: false };
  }

  if (total === 0) return { tamanho: 0, folgas: {}, avisos, ok: true };

  const inicios = iniciosInternos(ativas, maxOff, variante, fixas);
  if (!inicios) {
    avisos.push(
      ativas.some((pessoa) => fixas[pessoa.id])
        ? "Não coube uma sequência com as folgas marcadas na semana 1."
        : "Não coube uma sequência fechada com o mínimo de cada função.",
    );
    return { tamanho: 0, folgas: {}, avisos, ok: false };
  }

  const folgas: Record<string, DiaUtil[]> = {};
  for (const pessoa of ativas) {
    const inicio = inicios[pessoa.id];
    folgas[pessoa.id] = ORDEM_INTERNA.map((_, semana) => ORDEM_INTERNA[(inicio + semana) % ORDEM_INTERNA.length]);
  }

  return { tamanho: ORDEM_INTERNA.length, folgas, avisos, ok: true };
}

function iniciosInternos(
  pessoas: PessoaEscala[],
  maxOff: Record<Funcao, number>,
  variante: number,
  fixas: Record<string, DiaUtil>,
) {
  const uso = zerarFuncoes();
  const inicios: Record<string, number> = {};

  for (const pessoa of pessoas) {
    const dia = fixas[pessoa.id];
    if (!dia) continue;
    const indice = ORDEM_INTERNA.indexOf(dia);
    if (indice < 0 || uso[dia][pessoa.funcao] >= maxOff[pessoa.funcao]) return null;
    uso[dia][pessoa.funcao] += 1;
    inicios[pessoa.id] = indice;
  }

  const livres = pessoas
    .filter((pessoa) => inicios[pessoa.id] === undefined)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id));

  for (const pessoa of livres) {
    let escolhido = -1;
    let melhorUso = Number.POSITIVE_INFINITY;
    let melhorPasso = Number.POSITIVE_INFINITY;

    for (let passo = 0; passo < ORDEM_INTERNA.length; passo += 1) {
      const indice = (variante + passo) % ORDEM_INTERNA.length;
      const dia = ORDEM_INTERNA[indice];
      if (uso[dia][pessoa.funcao] >= maxOff[pessoa.funcao]) continue;
      const ocupado = FUNCOES.reduce((soma, funcao) => soma + uso[dia][funcao], 0);
      if (ocupado < melhorUso || (ocupado === melhorUso && passo < melhorPasso)) {
        melhorUso = ocupado;
        melhorPasso = passo;
        escolhido = indice;
      }
    }

    if (escolhido < 0) return null;
    uso[ORDEM_INTERNA[escolhido]][pessoa.funcao] += 1;
    inicios[pessoa.id] = escolhido;
  }

  return inicios;
}

export function montarRotinas(input: {
  pessoas: PessoaEscala[];
  diasPrioridade: readonly DiaSemana[];
  minimos: Pick<Configuracao, "minimoCaixas" | "minimoMotoristas" | "minimoAtendentes">;
  variante?: number;
  fixas?: Record<string, DiaUtil>;
}): Rotinas {
  const internos = input.pessoas.filter((pessoa) => pessoa.funcao !== "Motorista");
  const externos = input.pessoas.filter((pessoa) => pessoa.funcao === "Motorista");
  const interno = montarCiclo({ ...input, pessoas: internos });
  const externo = montarCicloExterno({ ...input, pessoas: externos });
  const erros = [interno, externo].filter((ciclo) => !ciclo.ok).map((ciclo) => ciclo.avisos.at(-1) ?? "");
  const erro = erros.filter(Boolean).join(" ");

  return {
    tamanho: interno.tamanho,
    tamanhoExterno: externo.tamanho,
    folgas: { ...interno.folgas, ...externo.folgas },
    avisos: [...interno.avisos, ...externo.avisos],
    ok: interno.ok && externo.ok,
    erro: erro || undefined,
  };
}

function montarCicloExterno(input: {
  pessoas: PessoaEscala[];
  diasPrioridade: readonly DiaSemana[];
  minimos: Pick<Configuracao, "minimoCaixas" | "minimoMotoristas" | "minimoAtendentes">;
  variante?: number;
  fixas?: Record<string, DiaUtil>;
}): Ciclo {
  const variante = input.variante ?? 0;
  const fixas = input.fixas ?? {};
  const maxOff = maximoDeFolgas(input.pessoas, input.minimos);
  const ativas = [...input.pessoas]
    .filter((pessoa) => maxOff[pessoa.funcao] > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id));
  const bloqueadas = input.pessoas.filter((pessoa) => maxOff[pessoa.funcao] <= 0);
  const avisos = avisosDeBloqueio(bloqueadas);
  const prioridade = DIAS_UTEIS.filter((dia) => input.diasPrioridade.includes(dia));
  const avisoFixas = avisoDasFixasExternas(input.pessoas, ativas, fixas, prioridade, maxOff.Motorista);

  if (avisoFixas) {
    avisos.push(avisoFixas);
    return { tamanho: 0, folgas: {}, avisos, ok: false };
  }

  if (ativas.length === 0) return { tamanho: 0, folgas: {}, avisos, ok: true };

  if (prioridade.length === 0) {
    avisos.push("Marque um dia de prioridade, de segunda a sábado, para a sequência dos motoristas.");
    return { tamanho: 0, folgas: {}, avisos, ok: false };
  }

  const inicios = iniciosDosMotoristas(ativas, prioridade, maxOff.Motorista, variante, fixas);
  if (!inicios) {
    avisos.push("Não coube a sequência dos motoristas só nos dias de prioridade, com o mínimo atual.");
    return { tamanho: 0, folgas: {}, avisos, ok: false };
  }

  const tamanho = prioridade.length;
  const folgas: Record<string, DiaUtil[]> = {};
  for (const pessoa of ativas) {
    const inicio = inicios[pessoa.id];
    folgas[pessoa.id] = Array.from({ length: tamanho }, (_, semana) => prioridade[(inicio + semana) % tamanho]);
  }

  return { tamanho, folgas, avisos, ok: true };
}

function iniciosDosMotoristas(
  pessoas: PessoaEscala[],
  dias: DiaUtil[],
  limite: number,
  variante: number,
  fixas: Record<string, DiaUtil>,
) {
  const uso = dias.map(() => 0);
  const inicios: Record<string, number> = {};

  for (const pessoa of pessoas) {
    const dia = fixas[pessoa.id];
    if (!dia) continue;
    const indice = dias.indexOf(dia);
    if (indice < 0 || uso[indice] >= limite) return null;
    uso[indice] += 1;
    inicios[pessoa.id] = indice;
  }

  const livres = pessoas
    .filter((pessoa) => inicios[pessoa.id] === undefined)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id));

  for (const pessoa of livres) {
    let escolhido = -1;
    let melhorUso = Number.POSITIVE_INFINITY;
    let melhorPasso = Number.POSITIVE_INFINITY;

    for (let passo = 0; passo < dias.length; passo += 1) {
      const indice = (variante + passo) % dias.length;
      if (uso[indice] >= limite) continue;
      if (uso[indice] < melhorUso || (uso[indice] === melhorUso && passo < melhorPasso)) {
        melhorUso = uso[indice];
        melhorPasso = passo;
        escolhido = indice;
      }
    }

    if (escolhido < 0) return null;
    uso[escolhido] += 1;
    inicios[pessoa.id] = escolhido;
  }

  return inicios;
}

function avisoDasFixasExternas(
  pessoas: PessoaEscala[],
  ativas: PessoaEscala[],
  fixas: Record<string, DiaUtil>,
  prioridade: DiaUtil[],
  limite: number,
) {
  const ativasPorId = new Set(ativas.map((pessoa) => pessoa.id));
  const uso = new Map<DiaUtil, number>();

  for (const pessoa of pessoas) {
    const dia = fixas[pessoa.id];
    if (!dia) continue;
    if (!ativasPorId.has(pessoa.id)) {
      return `${pessoa.nome} não pode folgar de segunda a sábado com o mínimo atual.`;
    }
    if (!prioridade.includes(dia)) {
      return `${pessoa.nome} só folga nos dias de prioridade na sequência externa.`;
    }
    const ocupado = (uso.get(dia) ?? 0) + 1;
    uso.set(dia, ocupado);
    if (ocupado > limite) {
      return `Na ${dia.toLowerCase()}, os motoristas marcados passam do máximo que pode folgar.`;
    }
  }

  return null;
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

function avisosDeBloqueio(bloqueadas: PessoaEscala[]) {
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

  return avisos;
}

function avisoDasFixas(
  pessoas: PessoaEscala[],
  ativas: PessoaEscala[],
  fixas: Record<string, DiaUtil>,
  maxOff: Record<Funcao, number>,
) {
  const ativasPorId = new Map(ativas.map((pessoa) => [pessoa.id, pessoa]));
  const uso = zerarFuncoes();

  for (const pessoa of pessoas) {
    const dia = fixas[pessoa.id];
    if (!dia) continue;
    if (!ativasPorId.has(pessoa.id)) {
      return `${pessoa.nome} não pode folgar de segunda a sábado com o mínimo atual.`;
    }
    uso[dia][pessoa.funcao] += 1;
    if (uso[dia][pessoa.funcao] > maxOff[pessoa.funcao]) {
      return `Na ${dia.toLowerCase()}, os ${rotuloFuncao(pessoa.funcao)} marcados passam do máximo que pode folgar.`;
    }
  }

  return null;
}

function rotuloFuncao(funcao: Funcao) {
  if (funcao === "Caixa") return "caixas";
  if (funcao === "Motorista") return "motoristas";
  return "atendentes";
}

function zerarFuncoes(): Record<DiaUtil, Record<Funcao, number>> {
  const uso = {} as Record<DiaUtil, Record<Funcao, number>>;
  for (const dia of DIAS_UTEIS) uso[dia] = { Caixa: 0, Atendente: 0, Motorista: 0 };
  return uso;
}

function juntar(nomes: string[]) {
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}
