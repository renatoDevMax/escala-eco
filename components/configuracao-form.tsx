"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { salvarConfiguracao } from "@/app/configuracao/actions";
import type { Funcao } from "@/lib/colaborador";
import { DIAS, validarConfiguracao, type Configuracao, type DiaSemana } from "@/lib/configuracao";

const campos = [
  { funcao: "Caixa", chave: "minimoCaixas", titulo: "Número mínimo de Caixas", singular: "caixa", plural: "caixas" },
  {
    funcao: "Motorista",
    chave: "minimoMotoristas",
    titulo: "Número mínimo de Motoristas",
    singular: "motorista",
    plural: "motoristas",
  },
  {
    funcao: "Atendente",
    chave: "minimoAtendentes",
    titulo: "Número mínimo de Atendentes",
    singular: "atendente",
    plural: "atendentes",
  },
] as const;

function textoLimite(singular: string, plural: string, limite: number) {
  if (limite < 1) return `Nenhum ${singular} cadastrado.`;
  if (limite === 1) return `Máximo de 1 ${singular}.`;
  return `De 1 a ${limite} ${plural}.`;
}

export function ConfiguracaoForm({
  config,
  limites,
}: {
  config: Configuracao;
  limites: Record<Funcao, number>;
}) {
  const router = useRouter();
  const [dias, setDias] = useState<DiaSemana[]>(config.diasPrioridade);
  const [minimos, setMinimos] = useState({
    minimoCaixas: config.minimoCaixas?.toString() ?? "",
    minimoMotoristas: config.minimoMotoristas?.toString() ?? "",
    minimoAtendentes: config.minimoAtendentes?.toString() ?? "",
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [pending, setPending] = useState(false);

  function alternarDia(dia: DiaSemana) {
    setSalvo(false);
    setDias((atuais) => (atuais.includes(dia) ? atuais.filter((item) => item !== dia) : [...atuais, dia]));
  }

  async function salvar() {
    const input = { diasPrioridade: dias, ...minimos };
    const parsed = validarConfiguracao(input, limites);
    if (!parsed.ok) {
      setErro(parsed.message);
      setSalvo(false);
      return;
    }

    setPending(true);
    setErro(null);

    try {
      const result = await salvarConfiguracao(input);
      if (!result.ok) {
        setErro(result.message);
        setSalvo(false);
        return;
      }
      setSalvo(true);
      router.refresh();
    } catch {
      setErro("Não foi possível salvar. Tente de novo.");
      setSalvo(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="stage"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void salvar();
      }}
    >
      <div className="config-block">
        <h2>Dias de prioridade</h2>
        <p className="field-hint">Selecione um ou mais dias da semana.</p>
        <div className="choices" role="group" aria-label="Dias de prioridade">
          {DIAS.map((dia) => (
            <label className="choice" key={dia}>
              <input
                type="checkbox"
                name="diasPrioridade"
                value={dia}
                checked={dias.includes(dia)}
                onChange={() => alternarDia(dia)}
              />
              <span>{dia}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="config-grid">
        {campos.map((campo) => {
          const limite = limites[campo.funcao];
          const livre = limite < 1;

          return (
            <label className="field" key={campo.chave}>
              <p className="config-label">{campo.titulo}</p>
              <input
                type="number"
                name={campo.chave}
                inputMode="numeric"
                min={livre ? undefined : 1}
                max={livre ? undefined : limite}
                step={1}
                disabled={livre}
                value={livre ? "" : minimos[campo.chave]}
                placeholder={livre ? "—" : "1"}
                onChange={(event) => {
                  setSalvo(false);
                  setMinimos({ ...minimos, [campo.chave]: event.target.value });
                }}
              />
              <p className="field-hint">{textoLimite(campo.singular, campo.plural, limite)}</p>
            </label>
          );
        })}
      </div>

      {erro ? (
        <p className="form-error" role="alert">
          {erro}
        </p>
      ) : null}

      <div className="config-save">
        {salvo ? (
          <p className="form-ok" role="status">
            Configuração salva.
          </p>
        ) : null}
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}
