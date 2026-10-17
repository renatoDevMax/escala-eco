"use client";

export default function ColaboradoresError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">Equipe</p>
        <h1>Colabor<span>adores</span></h1>
      </header>
      <div className="stage">
        <div className="empty">
          <div>
            <strong>Não foi possível carregar a lista</strong>
            <p>A consulta ao MongoDB falhou. Tente de novo em instantes.</p>
            <button className="btn btn-primary retry" type="button" onClick={reset}>
              Tentar de novo
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
