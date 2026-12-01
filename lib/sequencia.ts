import { FUNCOES, type Funcao } from "@/lib/colaborador";
import type { Configuracao, DiaSemana } from "@/lib/configuracao";
import { DIAS_UTEIS, type DiaUtil, type PessoaEscala } from "@/lib/folgas";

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

  const capacidade = Math.min(total, FUNCOES.reduce((soma, funcao) => soma + maxOff[funcao], 0));
  const prioridade = DIAS_UTEIS.filter((dia) => input.diasPrioridade.includes(dia));
  const pisos = pisosDasFixas(ativas, fixas);
  let anel: DiaUtil[] | null = null;
  let offsets: Record<string, number> | null = null;

  for (const metas of candidatosDeMetas(total, prioridade, capacidade, pisos)) {
    anel = anelDaSequencia(metas, total, variante);
    offsets = anel ? atribuirOffsets(ativas, anel, maxOff, variante, fixas) : null;
    if (anel && offsets) break;
    anel = null;
    offsets = null;
  }

  if (!anel || !offsets) {
    avisos.push(
      temPiso(pisos)
        ? "Não coube uma sequência com as folgas marcadas na semana 1."
        : "Não coube uma sequência fechada com o mínimo de cada função.",
    );
    return { tamanho: 0, folgas: {}, avisos, ok: false };
  }

  const folgas: Record<string, DiaUtil[]> = {};
  for (const pessoa of ativas) {
    const offset = offsets[pessoa.id];
    folgas[pessoa.id] = Array.from({ length: total }, (_, semana) => anel[(semana + offset) % total]);
  }

  return { tamanho: total, folgas, avisos, ok: true };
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

function metasDaSemana(
  total: number,
  prioridade: DiaUtil[],
  limite: number,
  pisos: Record<DiaUtil, number> = zerar(),
): Record<DiaUtil, number> | null {
  if (limite < 1) return null;
  if (DIAS_UTEIS.some((dia) => pisos[dia] > limite)) return null;

  const usados = DIAS_UTEIS.reduce((soma, dia) => soma + pisos[dia], 0);
  if (usados > total) return null;

  const metas = { ...pisos };
  let restante = total - usados;
  const outros = prioridade.filter((dia) => dia !== "Sábado");
  const normais = DIAS_UTEIS.filter((dia) => dia !== "Sábado" && !outros.includes(dia));
  const cobertura = (["Sábado", ...outros, ...normais] as DiaUtil[]).filter((dia, indice, lista) => lista.indexOf(dia) === indice);

  for (const dia of cobertura) {
    if (restante <= 0) break;
    if (metas[dia] >= 1 || metas[dia] >= limite) continue;
    metas[dia] += 1;
    restante -= 1;
  }

  const receptores = prioridade.includes("Sábado") ? (["Sábado", ...outros] as DiaUtil[]) : outros.length > 0 ? outros : (["Sábado"] as DiaUtil[]);
  restante = espalharExtras(metas, receptores, restante, limite);
  restante = espalharExtras(
    metas,
    normais.filter((dia) => !receptores.includes(dia)),
    restante,
    limite,
  );
  if (restante > 0) return null;
  return metas;
}

function candidatosDeMetas(total: number, prioridade: DiaUtil[], limite: number, pisos: Record<DiaUtil, number>) {
  const base = metasDaSemana(total, prioridade, limite, pisos);
  if (!base) return [];

  const outros = prioridade.filter((dia) => dia !== "Sábado");
  const normais = DIAS_UTEIS.filter((dia) => dia !== "Sábado" && !outros.includes(dia));
  const lista: Record<DiaUtil, number>[] = [{ ...base }];
  let atual = { ...base };

  for (let passo = 0; passo < total && atual.Sábado > Math.max(1, pisos.Sábado); passo += 1) {
    const destino = [...outros, ...normais].find((dia) => atual[dia] < limite);
    if (!destino) break;
    atual = { ...atual, Sábado: atual.Sábado - 1, [destino]: atual[destino] + 1 };
    lista.push(atual);
  }

  return lista;
}

function espalharExtras(metas: Record<DiaUtil, number>, dias: DiaUtil[], restante: number, limite: number) {
  while (restante > 0) {
    const abertos = dias
      .filter((dia) => metas[dia] < limite)
      .sort((a, b) => metas[a] - metas[b] || preferencia(a) - preferencia(b));
    if (abertos.length === 0) break;
    metas[abertos[0]] += 1;
    restante -= 1;
  }

  return restante;
}

function anelDaSequencia(metas: Record<DiaUtil, number>, total: number, variante: number): DiaUtil[] | null {
  if (DIAS_UTEIS.reduce((soma, dia) => soma + metas[dia], 0) !== total) return null;

  const base = construirAnel(metas, total);
  const giro = ((variante % total) + total) % total;
  const girado = base.slice(giro).concat(base.slice(0, giro));
  return semVizinhosIguais(girado) ? girado : base;
}

function construirAnel(metas: Record<DiaUtil, number>, total: number): DiaUtil[] {
  const slots: (DiaUtil | null)[] = Array.from({ length: total }, () => null);
  const ordem = [...DIAS_UTEIS].filter((dia) => metas[dia] > 0).sort((a, b) => metas[b] - metas[a] || preferencia(a) - preferencia(b));

  for (const dia of ordem) {
    const livres = slots.flatMap((slot, indice) => (slot === null ? [indice] : []));
    for (const indice of espalhar(livres, metas[dia], total)) slots[indice] = dia;
  }

  return slots.map((slot) => slot ?? "Segunda");
}

function preferencia(dia: DiaUtil) {
  if (dia === "Sábado") return 0;
  return DIAS_UTEIS.indexOf(dia) + 1;
}

function espalhar(livres: number[], quantidade: number, total: number) {
  if (quantidade <= 0) return [];
  const disponiveis = [...livres];
  const escolhidos: number[] = [];
  escolhidos.push(disponiveis.shift() ?? 0);

  while (escolhidos.length < quantidade && disponiveis.length > 0) {
    let melhorIndice = 0;
    let melhorDistancia = -1;
    for (let indice = 0; indice < disponiveis.length; indice += 1) {
      const distancia = Math.min(...escolhidos.map((ponto) => distanciaCircular(disponiveis[indice], ponto, total)));
      if (distancia > melhorDistancia) {
        melhorDistancia = distancia;
        melhorIndice = indice;
      }
    }
    escolhidos.push(disponiveis.splice(melhorIndice, 1)[0]);
  }

  return escolhidos;
}

function atribuirOffsets(
  pessoas: PessoaEscala[],
  anel: DiaUtil[],
  maxOff: Record<Funcao, number>,
  variante: number,
  fixas: Record<string, DiaUtil>,
) {
  const total = anel.length;
  const ordem = [...pessoas].sort((a, b) => {
    const fixaA = fixas[a.id] ? 0 : 1;
    const fixaB = fixas[b.id] ? 0 : 1;
    if (fixaA !== fixaB) return fixaA - fixaB;
    if (maxOff[a.funcao] !== maxOff[b.funcao]) return maxOff[a.funcao] - maxOff[b.funcao];
    const nomes = a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);
    return variante % 2 === 0 ? nomes : -nomes;
  });
  const usados = new Set<number>();
  const parcial: { pessoa: PessoaEscala; offset: number }[] = [];
  const offsets: Record<string, number> = {};

  function dfs(indice: number): boolean {
    if (indice === ordem.length) return true;
    const pessoa = ordem[indice];

    for (let passo = 0; passo < total; passo += 1) {
      const offset = (variante + passo) % total;
      if (usados.has(offset)) continue;
      if (fixas[pessoa.id] && anel[offset] !== fixas[pessoa.id]) continue;
      parcial.push({ pessoa, offset });
      usados.add(offset);
      if (cabe(parcial, anel, maxOff) && dfs(indice + 1)) {
        offsets[pessoa.id] = offset;
        return true;
      }
      parcial.pop();
      usados.delete(offset);
    }

    return false;
  }

  return dfs(0) ? offsets : null;
}

function cabe(parcial: { pessoa: PessoaEscala; offset: number }[], anel: DiaUtil[], maxOff: Record<Funcao, number>) {
  const total = anel.length;

  for (let semana = 0; semana < total; semana += 1) {
    const uso = zerarFuncoes();
    for (const item of parcial) {
      const dia = anel[(semana + item.offset) % total];
      uso[dia][item.pessoa.funcao] += 1;
      if (uso[dia][item.pessoa.funcao] > maxOff[item.pessoa.funcao]) return false;
    }
  }

  return true;
}

function semVizinhosIguais(anel: DiaUtil[]) {
  return anel.every((dia, indice) => dia !== anel[(indice + 1) % anel.length]);
}

function distanciaCircular(a: number, b: number, total: number) {
  const distancia = Math.abs(a - b);
  return Math.min(distancia, total - distancia);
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

function pisosDasFixas(ativas: PessoaEscala[], fixas: Record<string, DiaUtil>) {
  const pisos = zerar();
  for (const pessoa of ativas) {
    const dia = fixas[pessoa.id];
    if (dia) pisos[dia] += 1;
  }
  return pisos;
}

function temPiso(pisos: Record<DiaUtil, number>) {
  return DIAS_UTEIS.some((dia) => pisos[dia] > 0);
}

function rotuloFuncao(funcao: Funcao) {
  if (funcao === "Caixa") return "caixas";
  if (funcao === "Motorista") return "motoristas";
  return "atendentes";
}

function zerar(): Record<DiaUtil, number> {
  return { Segunda: 0, Terça: 0, Quarta: 0, Quinta: 0, Sexta: 0, Sábado: 0 };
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
