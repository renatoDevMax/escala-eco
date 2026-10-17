"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/colaborador";
import { validarConfiguracao } from "@/lib/configuracao";
import { salvarConfiguracaoNoBanco, obterConfiguracao, type FolgaSemana1 } from "@/lib/configuracoes";
import { contarPorFuncao, listarColaboradores } from "@/lib/colaboradores";
import { recalcularSequenciaNoBanco } from "@/lib/escalas";
import { isDiaUtil } from "@/lib/folgas";
import { inicioDaSemanaAtual } from "@/lib/semana";

export async function salvarConfiguracao(input: {
  diasPrioridade: string[];
  minimoCaixas: string;
  minimoMotoristas: string;
  minimoAtendentes: string;
}): Promise<ActionResult> {
  const limites = await contarPorFuncao();
  const parsed = validarConfiguracao(input, limites);
  if (!parsed.ok) return parsed;

  try {
    await salvarConfiguracaoNoBanco(parsed.value);
  } catch {
    return { ok: false, message: "Não foi possível salvar a configuração." };
  }

  revalidatePath("/configuracao");
  return { ok: true };
}

export async function recalcularPelasFolgas(marcas: { colaboradorId: string; dia: string }[]): Promise<ActionResult> {
  const folgas = normalizarMarcas(marcas);
  if (!folgas.ok) return folgas;

  const [colaboradores, configuracao] = await Promise.all([listarColaboradores(), obterConfiguracao()]);
  const resultado = await recalcularSequenciaNoBanco({
    hojeInicio: inicioDaSemanaAtual(new Date()),
    pessoas: colaboradores.map((colaborador) => ({
      id: colaborador.id,
      nome: colaborador.nome,
      funcao: colaborador.funcao,
    })),
    configuracao,
    folgasSemana1: folgas.value,
  });

  if (!resultado.ok) return resultado;
  revalidatePath("/configuracao");
  revalidatePath("/escala");
  return { ok: true };
}

function normalizarMarcas(marcas: { colaboradorId: string; dia: string }[]): { ok: true; value: FolgaSemana1[] } | { ok: false; message: string } {
  if (!Array.isArray(marcas)) return { ok: false, message: "As folgas da semana 1 estão inválidas." };
  const vistas = new Set<string>();
  const value: FolgaSemana1[] = [];

  for (const marca of marcas) {
    if (!marca || typeof marca.colaboradorId !== "string" || !marca.colaboradorId || !isDiaUtil(marca.dia)) {
      return { ok: false, message: "Há uma folga inválida na semana 1." };
    }
    if (vistas.has(marca.colaboradorId)) {
      return { ok: false, message: "Cada pessoa pode ter só uma folga marcada na semana 1." };
    }
    vistas.add(marca.colaboradorId);
    value.push({ colaboradorId: marca.colaboradorId, dia: marca.dia });
  }

  return { ok: true, value };
}
