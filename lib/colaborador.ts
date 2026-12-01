export const FUNCOES = ["Caixa", "Atendente", "Motorista"] as const;

export type Funcao = (typeof FUNCOES)[number];

export type Colaborador = {
  id: string;
  nome: string;
  contato: string;
  funcao: Funcao;
};

export type ColaboradorInput = {
  nome: string;
  contato: string;
  funcao: Funcao;
};

export type ActionResult = { ok: true } | { ok: false; message: string };

export type Validacao =
  | { ok: true; value: ColaboradorInput }
  | { ok: false; message: string };

export function ordenarNaEscala<T extends { id: string; nome: string; funcao: Funcao }>(pessoas: readonly T[]): T[] {
  return [...pessoas].sort((a, b) => {
    const grupo = Number(a.funcao === "Motorista") - Number(b.funcao === "Motorista");
    if (grupo !== 0) return grupo;
    return a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);
  });
}

export function isFuncao(value: unknown): value is Funcao {
  return typeof value === "string" && (FUNCOES as readonly string[]).includes(value);
}

export function validarColaborador(input: {
  nome: string;
  contato: string;
  funcao: string;
}): Validacao {
  const nome = input.nome.trim();
  const contato = input.contato.trim();

  if (!nome) return { ok: false, message: "Informe o nome." };
  if (!contato) return { ok: false, message: "Informe o contato." };
  if (!isFuncao(input.funcao)) return { ok: false, message: "Escolha uma função." };
  if (nome.length > 80 || contato.length > 80) {
    return { ok: false, message: "Nome e contato precisam ter no máximo 80 caracteres." };
  }

  return { ok: true, value: { nome, contato, funcao: input.funcao } };
}
