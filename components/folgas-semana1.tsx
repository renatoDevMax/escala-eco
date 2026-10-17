"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recalcularPelasFolgas } from "@/app/configuracao/actions";
import type { Funcao } from "@/lib/colaborador";
import { DIAS, type DiaSemana } from "@/lib/configuracao";
import { isDiaUtil, type DiaUtil } from "@/lib/folgas";

const siglas: Record<DiaSemana, string> = {
  Segunda: "Seg",
  Terça: "Ter",
  Quarta: "Qua",
  Quinta: "Qui",
  Sexta: "Sex",
  Sábado: "Sáb",
  Domingo: "Dom",
};

export function FolgasSemana1({
  colaboradores,
  marcas,
}: {
  colaboradores: { id: string; nome: string; funcao: Funcao }[];
  marcas: { colaboradorId: string; dia: DiaUtil }[];
}) {
  const router = useRouter();
  const [folgas, setFolgas] = useState<Record<string, DiaUtil>>(() =>
    Object.fromEntries(marcas.map((marca) => [marca.colaboradorId, marca.dia])),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function alternar(id: string, dia: DiaUtil) {
    setErro(null);
    setFolgas((atuais) => {
      const proximas = { ...atuais };
      if (proximas[id] === dia) delete proximas[id];
      else proximas[id] = dia;
      return proximas;
    });
  }

  function recalcular() {
    const payload = Object.entries(folgas).map(([colaboradorId, dia]) => ({ colaboradorId, dia }));
    startTransition(async () => {
      try {
        const resultado = await recalcularPelasFolgas(payload);
        if (!resultado.ok) {
          setErro(resultado.message);
          return;
        }
        setErro(null);
        router.refresh();
      } catch {
        setErro("Não foi possível recalcular. Tente de novo.");
      }
    });
  }

  return (
    <section className="stage config-folgas">
      <h2>Folgas da semana 1</h2>
      <p className="field-hint">
        Tudo começa em Trabalho. Clique numa célula para marcar a folga dessa pessoa na primeira semana da sequência. Domingo continua folga de todo mundo.
      </p>

      <div className="escala-scroll">
        <div className="escala-grid" role="grid" aria-label="Folgas da semana 1">
          <div className="escala-canto" />
          {DIAS.map((dia) => (
            <div className="escala-dia escala-dia-fixo" key={dia} role="columnheader">
              <span className="escala-sigla">{siglas[dia]}</span>
            </div>
          ))}

          {colaboradores.length === 0 ? (
            <p className="escala-vazio">Nenhum colaborador cadastrado.</p>
          ) : (
            colaboradores.map((colaborador) => (
              <div className="escala-linha" key={colaborador.id}>
                <div className="escala-nome" role="rowheader">
                  <span>{colaborador.nome}</span>
                  <span className={`role role-${colaborador.funcao.toLowerCase()}`}>{colaborador.funcao}</span>
                </div>
                {DIAS.map((dia) => {
                  if (dia === "Domingo") {
                    return (
                      <div key={dia} className="escala-celula is-folga is-fixa" aria-label={`${colaborador.nome}, domingo, folga`}>
                        <span className="escala-marca is-folga">Folga</span>
                      </div>
                    );
                  }

                  const marcada = folgas[colaborador.id] === dia;
                  return (
                    <button
                      key={dia}
                      type="button"
                      className={`escala-celula${marcada ? " is-folga" : ""}`}
                      aria-pressed={marcada}
                      aria-label={`${colaborador.nome}, ${dia.toLowerCase()}, ${marcada ? "folga" : "trabalha"}`}
                      onClick={() => {
                        if (isDiaUtil(dia)) alternar(colaborador.id, dia);
                      }}
                    >
                      <span className={marcada ? "escala-marca is-folga" : "escala-marca is-trabalho"}>{marcada ? "Folga" : "Trabalho"}</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>

      {erro ? (
        <p className="form-error" role="alert">
          {erro}
        </p>
      ) : null}

      <div className="config-save">
        <button className="btn btn-primary" type="button" disabled={pending || colaboradores.length === 0} onClick={recalcular}>
          {pending ? "Recalculando…" : "Recalcular"}
        </button>
      </div>
    </section>
  );
}
