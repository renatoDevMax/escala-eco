import { isDia, configuracaoVazia, type Configuracao, type DiaSemana } from "@/lib/configuracao";
import { isDiaUtil, type DiaUtil } from "@/lib/folgas";
import { getDb } from "@/lib/mongodb";

const ID = "principal";

type ConfigDoc = Configuracao & {
  _id: string;
  folgasSemana1?: { colaboradorId?: unknown; dia?: unknown }[];
};

export type FolgaSemana1 = { colaboradorId: string; dia: DiaUtil };

export async function obterConfiguracao(): Promise<Configuracao> {
  const db = await getDb();
  const doc = await db.collection<ConfigDoc>("configuracao").findOne({ _id: ID });

  if (!doc || !Array.isArray(doc.diasPrioridade)) return configuracaoVazia;

  const diasPrioridade = doc.diasPrioridade.filter((dia): dia is DiaSemana => isDia(dia));

  return {
    diasPrioridade,
    minimoCaixas: numeroOuNulo(doc.minimoCaixas),
    minimoMotoristas: numeroOuNulo(doc.minimoMotoristas),
    minimoAtendentes: numeroOuNulo(doc.minimoAtendentes),
  };
}

export async function salvarConfiguracaoNoBanco(config: Configuracao) {
  const db = await getDb();
  await db.collection<ConfigDoc>("configuracao").updateOne({ _id: ID }, { $set: config }, { upsert: true });
}

export async function obterFolgasSemana1(): Promise<FolgaSemana1[]> {
  const db = await getDb();
  const doc = await db.collection<ConfigDoc>("configuracao").findOne({ _id: ID });
  return normalizarFolgas(doc?.folgasSemana1);
}

export async function salvarFolgasSemana1(folgas: FolgaSemana1[]) {
  const db = await getDb();
  await db.collection<ConfigDoc>("configuracao").updateOne(
    { _id: ID },
    { $set: { folgasSemana1: normalizarFolgas(folgas) } },
    { upsert: true },
  );
}

function normalizarFolgas(folgas: { colaboradorId?: unknown; dia?: unknown }[] | undefined): FolgaSemana1[] {
  if (!Array.isArray(folgas)) return [];
  const vistas = new Set<string>();
  const validas: FolgaSemana1[] = [];

  for (const item of folgas) {
    if (!item || typeof item.colaboradorId !== "string" || !item.colaboradorId || typeof item.dia !== "string" || !isDiaUtil(item.dia)) {
      continue;
    }
    if (vistas.has(item.colaboradorId)) continue;
    vistas.add(item.colaboradorId);
    validas.push({ colaboradorId: item.colaboradorId, dia: item.dia });
  }

  return validas;
}

function numeroOuNulo(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;
}
