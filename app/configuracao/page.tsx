import { Suspense } from "react";
import { connection } from "next/server";
import { ConfiguracaoForm } from "@/components/configuracao-form";
import { FolgasSemana1 } from "@/components/folgas-semana1";
import { SenhaConfiguracao } from "@/components/senha-configuracao";
import { contarPorFuncao, listarColaboradores } from "@/lib/colaboradores";
import { obterConfiguracao, obterFolgasSemana1 } from "@/lib/configuracoes";

export default function ConfiguracaoPage() {
  return (
    <SenhaConfiguracao>
      <section>
        <header className="page-head">
          <p className="eyebrow">Escala</p>
          <h1>Configura<span>ção</span></h1>
          <p className="lede">
            Defina os dias de prioridade, o mínimo de cada função e as folgas fixas da primeira semana.
          </p>
        </header>

        <Suspense fallback={<FormularioFallback />}>
          <Formulario />
        </Suspense>
      </section>
    </SenhaConfiguracao>
  );
}

async function Formulario() {
  await connection();
  const [config, limites, colaboradores, marcas] = await Promise.all([
    obterConfiguracao(),
    contarPorFuncao(),
    listarColaboradores(),
    obterFolgasSemana1(),
  ]);
  return (
    <>
      <ConfiguracaoForm config={config} limites={limites} />
      <FolgasSemana1
        colaboradores={colaboradores.map((colaborador) => ({
          id: colaborador.id,
          nome: colaborador.nome,
          funcao: colaborador.funcao,
        }))}
        marcas={marcas}
        diasPrioridade={config.diasPrioridade}
      />
    </>
  );
}

function FormularioFallback() {
  return (
    <div className="stage" aria-busy="true">
      <div className="empty">
        <p>Carregando configuração…</p>
      </div>
    </div>
  );
}
