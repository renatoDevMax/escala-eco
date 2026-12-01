import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { EscalaSemana } from "@/components/escala-semana";
import { listarColaboradores } from "@/lib/colaboradores";
import { obterConfiguracao } from "@/lib/configuracoes";
import { garantirSequencia } from "@/lib/escalas";
import { ehSegunda, inicioDaSemanaAtual, isoDeHoje, montarSemanaDoInicio } from "@/lib/semana";

export default function EscalaPage({
  searchParams,
}: {
  searchParams: Promise<{ semana?: string | string[] }>;
}) {
  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">Semana</p>
        <h1>Es<span>cala</span></h1>
        <p className="lede">
          Todo mundo folga no domingo e mais um dia. Caixas e atendentes seguem a sequência interna. Motoristas folgam à parte, só nos dias de prioridade, e trocam de dia a cada semana.
        </p>
      </header>

      <Suspense fallback={<GradeFallback />}>
        <Grade searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Grade({ searchParams }: { searchParams: Promise<{ semana?: string | string[] }> }) {
  await connection();
  const params = await searchParams;
  const bruto = typeof params.semana === "string" ? params.semana : undefined;
  const agora = new Date();
  const hojeInicio = inicioDaSemanaAtual(agora);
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

  const esperada = sequencia.inicio === hojeInicio ? "/escala" : `/escala?semana=${sequencia.inicio}`;
  const atual = bruto ? `/escala?semana=${bruto}` : "/escala";
  if (atual !== esperada) redirect(esperada);

  return (
    <EscalaSemana
      key={sequencia.inicio}
      colaboradores={pessoas}
      semana={montarSemanaDoInicio(sequencia.inicio, isoDeHoje(agora))}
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
    />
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
