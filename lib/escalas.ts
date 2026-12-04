import type { Configuracao, DiaSemana } from "@/lib/configuracao";
import type { Funcao } from "@/lib/colaborador";
import { obterFolgasSemana1, salvarFolgasSemana1, type FolgaSemana1 } from "@/lib/configuracoes";
import { isDiaUtil, type DiaUtil, type PessoaEscala, type ResultadoFolgas } from "@/lib/folgas";
import { getDb } from "@/lib/mongodb";
import { montarRotinas } from "@/lib/sequencia";
import { deslocarInicio, diferencaEmSemanas } from "@/lib/semana";

const HORIZONTE = 104;
const SEQUENCIA_ID = "vigente";

type EscalaDoc = {
  _id: string;
  atribuicoes: { colaboradorId: string; dia: DiaUtil }[];
  equipe: { id: string; funcao: Funcao }[];
  diasPrioridade: DiaSemana[];
  minimoCaixas: number | null;
  minimoMotoristas: number | null;
  minimoAtendentes: number | null;
  avisos: string[];
};

type SequenciaDoc = {
  _id: typeof SEQUENCIA_ID;
  inicio: string;
  assinatura: string;
  variante: number;
  tamanho: number;
  tamanhoExterno?: number;
  folgas: Record<string, DiaUtil[]>;
  avisos: string[];
};

export async function garantirSequencia(input: {
  alvo: string;
  hojeInicio: string;
  pessoas: PessoaEscala[];
  configuracao: Configuracao;
}): Promise<{
  inicio: string;
  origem: string;
  passo: number;
  tamanho: number;
  passoExterno: number;
  tamanhoExterno: number;
  resultado: ResultadoFolgas;
  linhas: Record<string, DiaUtil[]>;
}> {
  const db = await getDb();
  const escalas = db.collection<EscalaDoc>("escalas");
  const sequencias = db.collection<SequenciaDoc>("sequencia");
  const assinaturaAtual = assinatura(input.pessoas, input.configuracao, await mapaDeFolgas(input.pessoas));
  let vigente = await sequencias.findOne({ _id: SEQUENCIA_ID });

  if (!vigente || typeof vigente.inicio !== "string" || !vigente.folgas) {
    const fixasIniciais = await mapaDeFolgas(input.pessoas);
    vigente = await gravarCiclo(sequencias, escalas, input.pessoas, input.configuracao, input.hojeInicio, 0, fixasIniciais);
  }

  let alvo = input.alvo;
  if (alvo < vigente.inicio) {
    const anterior = await escalas.findOne({ _id: alvo });
    if (!anterior) alvo = vigente.inicio;
  }
  if (diferencaEmSemanas(input.hojeInicio, alvo) > HORIZONTE) alvo = deslocarInicio(input.hojeInicio, HORIZONTE);

  if (alvo < vigente.inicio) {
    const salva = await escalas.findOne({ _id: alvo });
    return {
      inicio: alvo,
      origem: vigente.inicio,
      passo: 0,
      tamanho: vigente.tamanho,
      passoExterno: 0,
      tamanhoExterno: vigente.tamanhoExterno ?? 0,
      resultado: salva ? ler(salva, input.pessoas) : { folgas: {}, avisos: [] },
      linhas: linhasDoCiclo(vigente, input.pessoas),
    };
  }

  const resultado = aplicarCiclo(vigente, alvo, input.pessoas, assinaturaAtual);
  await escalas.replaceOne({ _id: alvo }, docDaSemana(alvo, input.pessoas, input.configuracao, resultado), { upsert: true });
  const diff = diferencaEmSemanas(vigente.inicio, alvo);

  return {
    inicio: alvo,
    origem: vigente.inicio,
    passo: passoDa(diff, vigente.tamanho),
    tamanho: vigente.tamanho,
    passoExterno: passoDa(diff, vigente.tamanhoExterno ?? 0),
    tamanhoExterno: vigente.tamanhoExterno ?? 0,
    resultado,
    linhas: linhasDoCiclo(vigente, input.pessoas),
  };
}

export async function folgasDasSemanas(input: { inicios: string[]; pessoas: PessoaEscala[] }) {
  const unicos = [...new Set(input.inicios)];
  const db = await getDb();
  const sequencia = await db.collection<SequenciaDoc>("sequencia").findOne({ _id: SEQUENCIA_ID });
  const passadas = unicos.filter((inicio) => !sequencia?.inicio || inicio < sequencia.inicio);
  const docs = passadas.length
    ? await db.collection<EscalaDoc>("escalas").find({ _id: { $in: passadas } }).toArray()
    : [];
  const salvas = new Map(docs.map((doc) => [String(doc._id), doc]));
  const porSemana: Record<string, Record<string, DiaUtil | null>> = {};

  for (const inicio of unicos) {
    if (!sequencia?.inicio || !sequencia.folgas || inicio < sequencia.inicio) {
      const doc = salvas.get(inicio);
      porSemana[inicio] = doc ? ler(doc, input.pessoas).folgas : semFolgaUtil(input.pessoas);
      continue;
    }
    porSemana[inicio] = aplicarCiclo(sequencia, inicio, input.pessoas, sequencia.assinatura).folgas;
  }

  return porSemana;
}

function semFolgaUtil(pessoas: PessoaEscala[]) {
  const folgas: Record<string, DiaUtil | null> = {};
  for (const pessoa of pessoas) folgas[pessoa.id] = null;
  return folgas;
}

function passoDa(diff: number, tamanho: number) {
  if (tamanho < 1) return 0;
  return ((diff % tamanho) + tamanho) % tamanho + 1;
}

function linhasDoCiclo(sequencia: SequenciaDoc, pessoas: PessoaEscala[]) {
  const linhas: Record<string, DiaUtil[]> = {};
  for (const pessoa of pessoas) {
    const bruta = sequencia.folgas?.[pessoa.id];
    linhas[pessoa.id] = Array.isArray(bruta) ? bruta.filter((dia): dia is DiaUtil => typeof dia === "string" && isDiaUtil(dia)) : [];
  }
  return linhas;
}

export async function recalcularSequenciaNoBanco(input: {
  hojeInicio: string;
  pessoas: PessoaEscala[];
  configuracao: Configuracao;
  folgasSemana1?: FolgaSemana1[];
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const db = await getDb();
  const escalas = db.collection<EscalaDoc>("escalas");
  const sequencias = db.collection<SequenciaDoc>("sequencia");
  const vigente = await sequencias.findOne({ _id: SEQUENCIA_ID });
  const anterior = impressao(vigente?.folgas);
  const partida = (vigente?.variante ?? 0) + 1;
  const fixas = mapa(input.folgasSemana1 ?? (await obterFolgasSemana1()), input.pessoas);
  let escolhida: number | null = null;
  let repetida: number | null = null;
  let aviso = "Não coube uma sequência com as folgas marcadas na semana 1.";

  for (let indice = 0; indice < 24; indice += 1) {
    const variante = partida + indice;
    const ciclo = montarRotinas({
      pessoas: input.pessoas,
      diasPrioridade: input.configuracao.diasPrioridade,
      minimos: input.configuracao,
      variante,
      fixas,
    });
    if (!ciclo.ok) {
      aviso = ciclo.erro ?? ciclo.avisos.at(-1) ?? aviso;
      continue;
    }
    if (impressao(ciclo.folgas) !== anterior) {
      escolhida = variante;
      break;
    }
    repetida ??= variante;
  }

  const usada = escolhida ?? repetida;
  if (usada === null) return { ok: false, message: aviso };

  if (input.folgasSemana1) await salvarFolgasSemana1(input.folgasSemana1);
  await gravarCiclo(sequencias, escalas, input.pessoas, input.configuracao, input.hojeInicio, usada, fixas);
  return { ok: true };
}

function aplicarCiclo(sequencia: SequenciaDoc, alvo: string, pessoas: PessoaEscala[], assinaturaAtual: string): ResultadoFolgas {
  const folgas: ResultadoFolgas["folgas"] = {};
  const diff = diferencaEmSemanas(sequencia.inicio, alvo);

  for (const pessoa of pessoas) {
    const linha = (sequencia.folgas?.[pessoa.id] ?? []).filter((dia): dia is DiaUtil => typeof dia === "string" && isDiaUtil(dia));
    if (linha.length === 0) {
      folgas[pessoa.id] = null;
      continue;
    }
    const posicao = ((diff % linha.length) + linha.length) % linha.length;
    folgas[pessoa.id] = linha[posicao];
  }

  const avisos = Array.isArray(sequencia.avisos) ? sequencia.avisos.filter((aviso) => typeof aviso === "string") : [];
  if (sequencia.assinatura !== assinaturaAtual) {
    avisos.push("A sequência continua a última que foi calculada. Ela só muda quando você recalcula.");
  }

  return { folgas, avisos };
}

async function gravarCiclo(
  sequencias: { replaceOne: (filter: { _id: typeof SEQUENCIA_ID }, doc: SequenciaDoc, options: { upsert: true }) => Promise<unknown> },
  escalas: { deleteMany: (filter: { _id: { $gte: string } }) => Promise<unknown> },
  pessoas: PessoaEscala[],
  configuracao: Configuracao,
  inicio: string,
  variante: number,
  fixas: Record<string, DiaUtil>,
) {
  const ciclo = montarRotinas({
    pessoas,
    diasPrioridade: configuracao.diasPrioridade,
    minimos: configuracao,
    variante,
    fixas,
  });

  const vigente: SequenciaDoc = {
    _id: SEQUENCIA_ID,
    inicio,
    assinatura: assinatura(pessoas, configuracao, fixas),
    variante,
    tamanho: ciclo.tamanho,
    tamanhoExterno: ciclo.tamanhoExterno,
    folgas: ciclo.folgas,
    avisos: ciclo.avisos,
  };
  await sequencias.replaceOne({ _id: SEQUENCIA_ID }, vigente, { upsert: true });
  await escalas.deleteMany({ _id: { $gte: inicio } });
  return vigente;
}

function impressao(folgas: Record<string, DiaUtil[] | undefined> | undefined) {
  if (!folgas) return "";
  return Object.keys(folgas)
    .sort()
    .map((id) => `${id}:${(folgas[id] ?? []).join(",")}`)
    .join("|");
}

function docDaSemana(inicio: string, pessoas: PessoaEscala[], configuracao: Configuracao, resultado: ResultadoFolgas): EscalaDoc {
  return {
    _id: inicio,
    atribuicoes: pessoas.flatMap((pessoa) => {
      const dia = resultado.folgas[pessoa.id];
      return dia ? [{ colaboradorId: pessoa.id, dia }] : [];
    }),
    equipe: pessoas.map((pessoa) => ({ id: pessoa.id, funcao: pessoa.funcao })),
    diasPrioridade: [...configuracao.diasPrioridade],
    minimoCaixas: configuracao.minimoCaixas,
    minimoMotoristas: configuracao.minimoMotoristas,
    minimoAtendentes: configuracao.minimoAtendentes,
    avisos: resultado.avisos,
  };
}

function ler(doc: EscalaDoc, pessoas: PessoaEscala[]): ResultadoFolgas {
  const folgas: ResultadoFolgas["folgas"] = {};
  for (const pessoa of pessoas) {
    const item = (doc.atribuicoes ?? []).find((atribuicao) => atribuicao.colaboradorId === pessoa.id);
    folgas[pessoa.id] = item && isDiaUtil(item.dia) ? item.dia : null;
  }
  return { folgas, avisos: Array.isArray(doc.avisos) ? doc.avisos.filter((aviso) => typeof aviso === "string") : [] };
}

function assinatura(pessoas: PessoaEscala[], configuracao: Configuracao, fixas: Record<string, DiaUtil>) {
  const equipe = pessoas
    .map((pessoa) => `${pessoa.id}:${pessoa.funcao}`)
    .sort()
    .join(",");
  const dias = [...configuracao.diasPrioridade].sort().join("|");
  const marcas = Object.entries(fixas)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, dia]) => `${id}:${dia}`)
    .join(",");
  const base = `${equipe}#${dias}#${configuracao.minimoCaixas}#${configuracao.minimoMotoristas}#${configuracao.minimoAtendentes}#externo#ordem-terca`;
  return marcas ? `${base}#${marcas}` : base;
}

async function mapaDeFolgas(pessoas: PessoaEscala[]) {
  return mapa(await obterFolgasSemana1(), pessoas);
}

function mapa(folgas: FolgaSemana1[], pessoas: PessoaEscala[]) {
  const ids = new Set(pessoas.map((pessoa) => pessoa.id));
  const fixas: Record<string, DiaUtil> = {};
  for (const folga of folgas) {
    if (ids.has(folga.colaboradorId)) fixas[folga.colaboradorId] = folga.dia;
  }
  return fixas;
}
