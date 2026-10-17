import { ObjectId, type WithId } from "mongodb";
import {
  isFuncao,
  type Colaborador,
  type ColaboradorInput,
  type Funcao,
} from "@/lib/colaborador";
import { getDb } from "@/lib/mongodb";

type ColaboradorDoc = {
  nome: string;
  contato: string;
  funcao: Colaborador["funcao"];
};

async function collection() {
  const db = await getDb();
  return db.collection<ColaboradorDoc>("colaboradores");
}

function toColaborador(doc: WithId<ColaboradorDoc>): Colaborador | null {
  if (!isFuncao(doc.funcao) || typeof doc.nome !== "string" || typeof doc.contato !== "string") {
    return null;
  }

  return {
    id: doc._id.toHexString(),
    nome: doc.nome,
    contato: doc.contato,
    funcao: doc.funcao,
  };
}

export async function contarPorFuncao(): Promise<Record<Funcao, number>> {
  const colaboradores = await collection();
  const rows = await colaboradores
    .aggregate<{ _id: string; total: number }>([{ $group: { _id: "$funcao", total: { $sum: 1 } } }])
    .toArray();

  const totais: Record<Funcao, number> = { Caixa: 0, Atendente: 0, Motorista: 0 };

  for (const row of rows) {
    if (isFuncao(row._id)) totais[row._id] = row.total;
  }

  return totais;
}

export async function listarColaboradores(): Promise<Colaborador[]> {
  const colaboradores = await collection();
  const docs = await colaboradores.find({}).toArray();

  return docs
    .map(toColaborador)
    .filter((item): item is Colaborador => item !== null)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function criarColaborador(input: ColaboradorInput) {
  const colaboradores = await collection();
  await colaboradores.insertOne(input);
}

export async function atualizarColaborador(id: string, input: ColaboradorInput) {
  if (!ObjectId.isValid(id)) return false;

  const colaboradores = await collection();
  const result = await colaboradores.updateOne({ _id: new ObjectId(id) }, { $set: input });
  return result.matchedCount > 0;
}

export async function excluirColaborador(id: string) {
  if (!ObjectId.isValid(id)) return false;

  const colaboradores = await collection();
  const result = await colaboradores.deleteOne({ _id: new ObjectId(id) });
  return result.deletedCount > 0;
}
