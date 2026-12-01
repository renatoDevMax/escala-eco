"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { recalcularSequencia } from "@/app/escala/actions";
import { ordenarNaEscala, type Funcao } from "@/lib/colaborador";
import type { DiaSemana } from "@/lib/configuracao";
import { DIAS_UTEIS, type DiaUtil } from "@/lib/folgas";
import { baixarFolgasColaborador, baixarQuadroSemana } from "@/lib/imagem-folgas";
import { diferencaEmSemanas, deslocarInicio, type DiaDaSemana } from "@/lib/semana";

const siglas: Record<DiaDaSemana["dia"], string> = {
  Segunda: "Seg",
  Terça: "Ter",
  Quarta: "Qua",
  Quinta: "Qui",
  Sexta: "Sex",
  Sábado: "Sáb",
  Domingo: "Dom",
};

export function EscalaSemana({
  colaboradores,
  semana,
  folgas,
  avisos,
  prioridade,
  inicio,
  origem,
  hojeInicio,
  passo,
  tamanho,
  passoExterno,
  tamanhoExterno,
  linhas,
}: {
  colaboradores: { id: string; nome: string; funcao: Funcao }[];
  semana: DiaDaSemana[];
  folgas: Record<string, DiaUtil | null>;
  avisos: string[];
  prioridade: DiaSemana[];
  inicio: string;
  origem: string;
  hojeInicio: string;
  passo: number;
  tamanho: number;
  passoExterno: number;
  tamanhoExterno: number;
  linhas: Record<string, DiaUtil[]>;
}) {
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [colaboradorId, setColaboradorId] = useState("");
  const [erroImagem, setErroImagem] = useState<string | null>(null);
  const [erroRecalculo, setErroRecalculo] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const dia = semana.find((item) => item.iso === selecionado) ?? null;
  const equipe = ordenarNaEscala(colaboradores);
  const inicioExterno = equipe.findIndex((pessoa) => pessoa.funcao === "Motorista");
  const anterior = inicio === origem ? null : deslocarInicio(inicio, -1);
  const proxima = diferencaEmSemanas(hojeInicio, inicio) >= 104 ? null : deslocarInicio(inicio, 1);

  return (
    <div className="stage escala-board">
      <div className="escala-nav">
        {anterior ? (
          <Link className="btn btn-ghost" href={hrefDaSemana(anterior, hojeInicio)} scroll={false}>
            Semana anterior
          </Link>
        ) : (
          <span className="btn btn-ghost escala-nav-off">Semana anterior</span>
        )}
        <div className="escala-nav-centro">
          <p className="escala-periodo">{rotuloSemana(semana)}</p>
          <CicloNaTela passo={passo} tamanho={tamanho} passoExterno={passoExterno} tamanhoExterno={tamanhoExterno} />
          {inicio === hojeInicio ? (
            <p className="escala-hoje">Esta semana</p>
          ) : (
            <Link className="escala-hoje" href="/escala" scroll={false}>
              Voltar para esta semana
            </Link>
          )}
        </div>
        {proxima ? (
          <Link className="btn btn-ghost" href={hrefDaSemana(proxima, hojeInicio)} scroll={false}>
            Próxima semana
          </Link>
        ) : (
          <span className="btn btn-ghost escala-nav-off">Próxima semana</span>
        )}
      </div>
      <div className="escala-recalc">
        <p className="escala-regra">{textoPrioridade(prioridade)}</p>
        <button
          className="btn btn-ghost"
          type="button"
          disabled={pending}
          onClick={() => {
            setErroRecalculo(null);
            startTransition(async () => {
              try {
                const resultado = await recalcularSequencia();
                if (!resultado.ok) {
                  setErroRecalculo(resultado.message);
                  return;
                }
                router.refresh();
              } catch {
                setErroRecalculo("Não foi possível recalcular. Tente de novo.");
              }
            });
          }}
        >
          {pending ? "Recalculando…" : "Recalcular sequência"}
        </button>
      </div>
      {erroRecalculo ? (
        <p className="form-error" role="alert">
          {erroRecalculo}
        </p>
      ) : null}
      {avisos.length > 0 && (
        <div className="escala-avisos">
          {avisos.map((aviso) => (
            <p key={aviso}>{aviso}</p>
          ))}
        </div>
      )}

      <div className="escala-scroll">
        <div className="escala-grid" role="grid" aria-label={`Semana de ${rotuloSemana(semana)}`}>
          <div className="escala-canto" />
          {semana.map((item) => {
            const ativo = item.iso === selecionado;

            return (
              <button
                key={item.iso}
                type="button"
                role="columnheader"
                className={`escala-dia${ativo ? " is-selected" : ""}${item.hoje ? " is-hoje" : ""}${prioridade.includes(item.dia) ? " is-prioridade" : ""}`}
                aria-pressed={ativo}
                onClick={() => setSelecionado(item.iso)}
              >
                <span className="escala-sigla">{siglas[item.dia]}</span>
                <span className="escala-numero">{item.numero}</span>
              </button>
            );
          })}

          {equipe.length === 0 ? (
            <p className="escala-vazio">Nenhum colaborador cadastrado.</p>
          ) : (
            equipe.map((colaborador, indice) => (
              <div className={classeDaLinha(colaborador.funcao, indice === inicioExterno)} key={colaborador.id}>
                <div className="escala-nome" role="rowheader">
                  <span>{colaborador.nome}</span>
                  <span className={`role role-${colaborador.funcao.toLowerCase()}`}>{colaborador.funcao}</span>
                </div>
                {semana.map((item) => {
                  const ativo = item.iso === selecionado;
                  const folga = item.dia === "Domingo" || folgas[colaborador.id] === item.dia;

                  return (
                    <button
                      key={item.iso}
                      type="button"
                      className={`escala-celula${ativo ? " is-selected" : ""}${folga ? " is-folga" : ""}`}
                      aria-label={`${colaborador.nome}, ${item.extenso}, ${folga ? "folga" : "trabalha"}`}
                      onClick={() => setSelecionado(item.iso)}
                    >
                      <span className={folga ? "escala-marca is-folga" : "escala-marca is-trabalho"}>{folga ? "Folga" : "Trabalho"}</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="escala-data" aria-live="polite">
        {dia ? (
          <>
            <p>{dia.extenso}</p>
            <p className="escala-quem">{textoFolga(dia, equipe, folgas)}</p>
          </>
        ) : (
          <p className="field-hint">Selecione um dia da semana.</p>
        )}
      </div>

      <div className="escala-export">
        <div className="escala-export-bloco">
          <div>
            <h2>Quadro de folgas da semana</h2>
            <p className="field-hint">Gera a imagem da tabela que está na tela.</p>
          </div>
          <button className="btn btn-primary" type="button" disabled={equipe.length === 0} aria-label="Gerar quadro de folgas da semana" onClick={() => gerarQuadro()}>
            Gerar
          </button>
        </div>

        <div className="escala-export-bloco">
          <div>
            <h2>Tabela de folgas por colaborador</h2>
            <p className="field-hint">Lista as folgas dessa pessoa em cada semana da sequência.</p>
          </div>
          <div className="escala-export-acoes">
            <select aria-label="Colaborador" value={colaboradorId} onChange={(event) => setColaboradorId(event.target.value)}>
              <option value="">Selecione</option>
              {equipe.map((colaborador) => (
                <option key={colaborador.id} value={colaborador.id}>
                  {colaborador.nome}
                </option>
              ))}
            </select>
            <button className="btn btn-primary" type="button" disabled={!colaboradorId} aria-label="Gerar tabela de folgas do colaborador" onClick={() => gerarLista()}>
              Gerar
            </button>
          </div>
        </div>
        {erroImagem ? (
          <p className="form-error" role="alert">
            {erroImagem}
          </p>
        ) : null}
      </div>
    </div>
  );

  function gerarQuadro() {
    setErroImagem(null);
    baixarQuadroSemana({ colaboradores: equipe, semana, folgas, passo, tamanho, passoExterno, tamanhoExterno }).catch(() => {
      setErroImagem("Não foi possível gerar a imagem da semana.");
    });
  }

  function gerarLista() {
    const colaborador = equipe.find((pessoa) => pessoa.id === colaboradorId);
    if (!colaborador) return;
    const linha = linhas[colaborador.id] ?? [];
    setErroImagem(null);
    baixarFolgasColaborador({
      colaborador,
      origem,
      tamanho: linha.length,
      linha,
    }).catch(() => {
      setErroImagem("Não foi possível gerar a imagem do colaborador.");
    });
  }
}

function CicloNaTela({
  passo,
  tamanho,
  passoExterno,
  tamanhoExterno,
}: {
  passo: number;
  tamanho: number;
  passoExterno: number;
  tamanhoExterno: number;
}) {
  if (tamanho > 0 && tamanhoExterno > 0) {
    return (
      <>
        <p className="escala-ciclo">Interno: semana {passo} de {tamanho}</p>
        <p className="escala-ciclo">Externo: semana {passoExterno} de {tamanhoExterno}</p>
      </>
    );
  }
  if (tamanho > 0) return <p className="escala-ciclo">Semana {passo} de {tamanho}</p>;
  if (tamanhoExterno > 0) return <p className="escala-ciclo">Externo: semana {passoExterno} de {tamanhoExterno}</p>;
  return null;
}

function classeDaLinha(funcao: Funcao, inicioExterno: boolean) {
  if (funcao !== "Motorista") return "escala-linha";
  return inicioExterno ? "escala-linha is-externo is-externo-inicio" : "escala-linha is-externo";
}

function rotuloSemana(semana: DiaDaSemana[]) {
  const inicio = semana[0];
  const fim = semana[6];
  if (inicio.iso.slice(0, 7) === fim.iso.slice(0, 7)) return `${inicio.numero} a ${fim.extenso}`;
  return `${inicio.extenso} a ${fim.extenso}`;
}

function hrefDaSemana(inicio: string, hojeInicio: string) {
  return inicio === hojeInicio ? "/escala" : `/escala?semana=${inicio}`;
}

function textoPrioridade(dias: DiaSemana[]) {
  const outros = (["Segunda", "Terça", "Quarta", "Quinta", "Sexta"] as const).filter((dia) => dias.includes(dia));
  const interno = outros.length === 0
    ? "No interno, cada dia útil tem alguém de folga. A folga que sobra fica no sábado."
    : `No interno, cada dia útil tem alguém de folga. As que sobram se dividem entre o sábado e ${listaDeDias(outros)}, e o sábado fica com a extra.`;
  const uteis = DIAS_UTEIS.filter((dia) => dias.includes(dia));
  if (uteis.length === 0) return `${interno} Os motoristas entram na sequência externa quando houver um dia de prioridade de segunda a sábado.`;
  if (uteis.length === 1) {
    const nome = uteis[0] === "Sábado" ? "no sábado" : `na ${uteis[0].toLowerCase()}`;
    return `${interno} Os motoristas folgam ${nome}, fora dessa sequência.`;
  }
  return `${interno} Os motoristas folgam só nos dias de prioridade e trocam de dia a cada semana.`;
}

function listaDeDias(dias: readonly string[]) {
  const nomes = dias.map((dia) => dia.toLowerCase());
  if (nomes.length === 1) return `a ${nomes[0]}`;
  return `${nomes.slice(0, -1).map((nome) => `a ${nome}`).join(", ")} e a ${nomes[nomes.length - 1]}`;
}

function textoFolga(
  dia: DiaDaSemana,
  colaboradores: { id: string; nome: string }[],
  folgas: Record<string, DiaUtil | null>,
) {
  if (dia.dia === "Domingo") return "Todo mundo folga.";

  const nomes = colaboradores.filter((colaborador) => folgas[colaborador.id] === dia.dia).map((colaborador) => colaborador.nome);
  if (nomes.length === 0) return "Ninguém folga neste dia.";
  if (nomes.length === 1) return `Folga: ${nomes[0]}.`;
  return `Folga: ${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}.`;
}
