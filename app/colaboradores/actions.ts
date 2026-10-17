"use server";

import { revalidatePath } from "next/cache";
import {
  validarColaborador,
  type ActionResult,
  type Funcao,
} from "@/lib/colaborador";
import {
  atualizarColaborador,
  criarColaborador,
  excluirColaborador,
} from "@/lib/colaboradores";

function atualizarTela() {
  revalidatePath("/colaboradores");
}

export async function salvarColaborador(
  id: string | null,
  input: { nome: string; contato: string; funcao: Funcao },
): Promise<ActionResult> {
  const parsed = validarColaborador(input);
  if (!parsed.ok) return parsed;

  try {
    if (id) {
      const atualizado = await atualizarColaborador(id, parsed.value);
      if (!atualizado) return { ok: false, message: "Colaborador não encontrado." };
    } else {
      await criarColaborador(parsed.value);
    }
  } catch {
    return { ok: false, message: "Não foi possível salvar no banco." };
  }

  atualizarTela();
  return { ok: true };
}

export async function removerColaborador(id: string): Promise<ActionResult> {
  try {
    const removido = await excluirColaborador(id);
    if (!removido) return { ok: false, message: "Colaborador não encontrado." };
  } catch {
    return { ok: false, message: "Não foi possível remover do banco." };
  }

  atualizarTela();
  return { ok: true };
}
