import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { EscalaMes } from "@/components/escala-mes";
import { EscalaSemana } from "@/components/escala-semana";
import { listarColaboradores } from "@/lib/colaboradores";
import { obterConfiguracao } from "@/lib/configuracoes";
import { folgasDasSemanas, garantirSequencia } from "@/lib/escalas";
import { caminhoEscala, diasDoMes, deslocarMes, ehMes, limitarMes, mesDeHoje } from "@/lib/mes";
import { ehSegunda, inicioDaSemanaAtual, isoDeHoje, montarSemanaDoInicio } from "@/lib/semana";

export default function EscalaPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string | string[]; mes?: string | string[] }>;
}) {
  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">Semana</p>
        <h1>Es<span>cala</span></h1>
        <p className="lede">
          Todo mundo folga no domingo e mais um dia. Caixas e atendentes seguem terça, segunda, quarta, quinta, sexta e sábado. Quem folga no sábado volta na terça. Motoristas continuam à parte, só nos dias de prioridade.
        </p>
      </header>

      <Suspense fallback={<GradeFallback />}>
        <Grade searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Grade({ searchParams }: { searchParams: Promise<{ semana?: string | string[]; mes?: string | string[] }> }) {
  await connection();
  const params = await searchParams;
  const bruto = typeof params.semana === "string" ? params.semana : undefined;
  const mesBruto = typeof params.mes === "string" ? params.mes : undefined;
  const agora = new Date();
  const hojeIso = isoDeHoje(agora);
  const hojeInicio = inicioDaSemanaAtual(agora);
  const atualMes = mesDeHoje(agora);
  const mes = limitarMes(mesBruto, agora);
  const pedido = bruto && ehSegunda(bruto) ? bruto : hojeInicio;
  const [colaboradores, configuracao] = await Promise.all([listarColaboradores(), obterConfiguracao()]);
  const pessoas = colaboradores.map((colaborador) => ({
    id: colaborador.id,
    nome: colaborador.nome,
    funcao: colaborador.funcao,
  }));
  const sequencia = await garantirSequencia({
    alvo: pedido,
    hojeInicio,
    pessoas,
    configuracao,
  });
  const dias = diasDoMes(mes, hojeIso);
  const folgasPorSemana = await folgasDasSemanas({
    inicios: dias.map((dia) => dia.inicioSemana),
    pessoas,
  });

  const esperada = caminhoEscala({ semana: sequencia.inicio, hojeInicio, mes, mesDeHoje: atualMes });
  const atual = caminhoEscala({
    semana: bruto && ehSegunda(bruto) ? bruto : undefined,
    hojeInicio,
    mes: mesBruto && ehMes(mesBruto) ? mesBruto : undefined,
    mesDeHoje: atualMes,
  });
  if (atual !== esperada) redirect(esperada);

  return (
    <>
      <EscalaSemana
        key={sequencia.inicio}
        colaboradores={pessoas}
        semana={montarSemanaDoInicio(sequencia.inicio, hojeIso)}
        folgas={sequencia.resultado.folgas}
        avisos={sequencia.resultado.avisos}
        prioridade={configuracao.diasPrioridade}
        inicio={sequencia.inicio}
        origem={sequencia.origem}
        hojeInicio={hojeInicio}
        passo={sequencia.passo}
        tamanho={sequencia.tamanho}
        passoExterno={sequencia.passoExterno}
        tamanhoExterno={sequencia.tamanhoExterno}
        linhas={sequencia.linhas}
        mes={mes}
        mesDeHoje={atualMes}
      />
      <EscalaMes
        colaboradores={pessoas}
        dias={dias}
        folgasPorSemana={folgasPorSemana}
        mes={mes}
        mesDeHoje={atualMes}
        semana={sequencia.inicio}
        hojeInicio={hojeInicio}
        minimo={deslocarMes(atualMes, -24)}
        maximo={limitarMes(deslocarMes(atualMes, 36), agora)}
      />
    </>
  );
}

function GradeFallback() {
  return (
    <div className="stage" aria-busy="true">
      <div className="empty">
        <p>Carregando a semana…</p>
      </div>
    </div>
  );
}
