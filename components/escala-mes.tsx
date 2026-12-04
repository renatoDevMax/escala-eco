import Link from "next/link";
import { ordenarNaEscala, type Funcao } from "@/lib/colaborador";
import type { DiaUtil } from "@/lib/folgas";
import { caminhoEscala, deslocarMes, rotuloDoMes, type DiaDoMes } from "@/lib/mes";

export function EscalaMes({
  colaboradores,
  dias,
  folgasPorSemana,
  mes,
  mesDeHoje,
  semana,
  hojeInicio,
  minimo,
  maximo,
}: {
  colaboradores: { id: string; nome: string; funcao: Funcao }[];
  dias: DiaDoMes[];
  folgasPorSemana: Record<string, Record<string, DiaUtil | null>>;
  mes: string;
  mesDeHoje: string;
  semana: string;
  hojeInicio: string;
  minimo: string;
  maximo: string;
}) {
  const equipe = ordenarNaEscala(colaboradores);
  const inicioExterno = equipe.findIndex((pessoa) => pessoa.funcao === "Motorista");
  const anterior = mes > minimo ? deslocarMes(mes, -1) : null;
  const proximo = mes < maximo ? deslocarMes(mes, 1) : null;

  return (
    <div className="stage escala-board escala-mes">
      <div className="escala-nav">
        {anterior ? (
          <Link className="btn btn-ghost" href={caminhoEscala({ semana, hojeInicio, mes: anterior, mesDeHoje })} scroll={false}>
            Mês anterior
          </Link>
        ) : (
          <span className="btn btn-ghost escala-nav-off">Mês anterior</span>
        )}
        <div className="escala-nav-centro">
          <p className="escala-periodo">{rotuloDoMes(mes)}</p>
          {mes === mesDeHoje ? (
            <p className="escala-hoje">Este mês</p>
          ) : (
            <Link className="escala-hoje" href={caminhoEscala({ semana, hojeInicio, mes: mesDeHoje, mesDeHoje })} scroll={false}>
              Voltar para este mês
            </Link>
          )}
        </div>
        {proximo ? (
          <Link className="btn btn-ghost" href={caminhoEscala({ semana, hojeInicio, mes: proximo, mesDeHoje })} scroll={false}>
            Próximo mês
          </Link>
        ) : (
          <span className="btn btn-ghost escala-nav-off">Próximo mês</span>
        )}
      </div>

      <div className="escala-scroll">
        <div
          className="escala-grid escala-grid-mes"
          role="grid"
          aria-label={`Mês de ${rotuloDoMes(mes)}`}
          style={{ gridTemplateColumns: `200px repeat(${dias.length}, 88px)` }}
        >
          <div className="escala-canto" />
          {dias.map((dia, indice) => (
            <div
              key={dia.iso}
              role="columnheader"
              className={`escala-dia escala-dia-mes${dia.hoje ? " is-hoje" : ""}${indice === dias.length - 1 ? " is-fim" : ""}`}
            >
              <span className="escala-sigla">{dia.rotulo}</span>
            </div>
          ))}

          {equipe.length === 0 ? (
            <p className="escala-vazio">Nenhum colaborador cadastrado.</p>
          ) : (
            equipe.map((colaborador, indice) => (
              <div className={classeDaLinha(colaborador.funcao, indice === inicioExterno)} key={colaborador.id}>
                <div className="escala-nome" role="rowheader">
                  <span>{colaborador.nome}</span>
                  <span className={`role role-${colaborador.funcao.toLowerCase()}`}>{colaborador.funcao}</span>
                </div>
                {dias.map((dia) => {
                  const folga = dia.dia === "Domingo" || folgasPorSemana[dia.inicioSemana]?.[colaborador.id] === dia.dia;
                  return (
                    <div
                      key={dia.iso}
                      className={`escala-celula${folga ? " is-folga" : ""}`}
                      aria-label={`${colaborador.nome}, ${dia.rotulo}, ${folga ? "folga" : "trabalha"}`}
                    >
                      <span className={folga ? "escala-marca is-folga" : "escala-marca is-trabalho"}>{folga ? "Folga" : "Trabalho"}</span>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function classeDaLinha(funcao: Funcao, inicioExterno: boolean) {
  if (funcao !== "Motorista") return "escala-linha";
  return inicioExterno ? "escala-linha is-externo is-externo-inicio" : "escala-linha is-externo";
}
