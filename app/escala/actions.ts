"use server";

import { revalidatePath } from "next/cache";
import { listarColaboradores } from "@/lib/colaboradores";
import { obterConfiguracao } from "@/lib/configuracoes";
import { recalcularSequenciaNoBanco } from "@/lib/escalas";
import { inicioDaSemanaAtual } from "@/lib/semana";

export async function recalcularSequencia() {
  const [colaboradores, configuracao] = await Promise.all([listarColaboradores(), obterConfiguracao()]);
  const resultado = await recalcularSequenciaNoBanco({
    hojeInicio: inicioDaSemanaAtual(new Date()),
    pessoas: colaboradores.map((colaborador) => ({
      id: colaborador.id,
      nome: colaborador.nome,
      funcao: colaborador.funcao,
    })),
    configuracao,
  });
  revalidatePath("/escala");
  return resultado;
}
