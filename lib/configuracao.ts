import type { Funcao } from "@/lib/colaborador";

export const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"] as const;

export type DiaSemana = (typeof DIAS)[number];

export type Configuracao = {
  diasPrioridade: DiaSemana[];
  minimoCaixas: number | null;
  minimoMotoristas: number | null;
  minimoAtendentes: number | null;
};

export const configuracaoVazia: Configuracao = {
  diasPrioridade: [],
  minimoCaixas: null,
  minimoMotoristas: null,
  minimoAtendentes: null,
};

const MINIMOS: { funcao: Funcao; campo: keyof Pick<Configuracao, "minimoCaixas" | "minimoMotoristas" | "minimoAtendentes">; nome: string }[] = [
  { funcao: "Caixa", campo: "minimoCaixas", nome: "caixas" },
  { funcao: "Motorista", campo: "minimoMotoristas", nome: "motoristas" },
  { funcao: "Atendente", campo: "minimoAtendentes", nome: "atendentes" },
];

export function isDia(value: unknown): value is DiaSemana {
  return typeof value === "string" && (DIAS as readonly string[]).includes(value);
}

export function validarConfiguracao(
  input: {
    diasPrioridade: string[];
    minimoCaixas: string;
    minimoMotoristas: string;
    minimoAtendentes: string;
  },
  limites: Record<Funcao, number>,
): { ok: true; value: Configuracao } | { ok: false; message: string } {
  if (!Array.isArray(input.diasPrioridade) || input.diasPrioridade.some((dia) => !isDia(dia))) {
    return { ok: false, message: "Há um dia da semana inválido." };
  }

  const diasPrioridade = DIAS.filter((dia) => input.diasPrioridade.includes(dia));
  const brutos = {
    minimoCaixas: input.minimoCaixas,
    minimoMotoristas: input.minimoMotoristas,
    minimoAtendentes: input.minimoAtendentes,
  };
  const value: Configuracao = { diasPrioridade, minimoCaixas: null, minimoMotoristas: null, minimoAtendentes: null };

  for (const item of MINIMOS) {
    const limite = limites[item.funcao];
    const bruto = brutos[item.campo].trim();

    if (limite < 1) {
      value[item.campo] = null;
      continue;
    }

    if (!/^\d+$/.test(bruto)) {
      return { ok: false, message: `Informe o número mínimo de ${item.nome}.` };
    }

    const numero = Number(bruto);
    if (numero < 1 || numero > limite) {
      return {
        ok: false,
        message: `O mínimo de ${item.nome} precisa ficar entre 1 e ${limite}.`,
      };
    }

    value[item.campo] = numero;
  }

  return { ok: true, value };
}
