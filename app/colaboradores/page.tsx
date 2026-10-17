import { Suspense } from "react";
import { connection } from "next/server";
import { ColaboradoresBoard } from "@/components/colaboradores-board";
import { listarColaboradores } from "@/lib/colaboradores";

export default function ColaboradoresPage() {
  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">Equipe</p>
        <h1>Colabor<span>adores</span></h1>
        <p className="lede">
          Cadastre quem entra na escala, com nome, contato e função.
        </p>
      </header>

      <Suspense fallback={<ListaFallback />}>
        <Lista />
      </Suspense>
    </section>
  );
}

async function Lista() {
  await connection();
  const colaboradores = await listarColaboradores();
  return <ColaboradoresBoard colaboradores={colaboradores} />;
}

function ListaFallback() {
  return (
    <div className="stage" aria-busy="true">
      <div className="stage-top">
        <h2>Lista</h2>
      </div>
      <div className="empty">
        <p>Carregando colaboradores…</p>
      </div>
    </div>
  );
}
