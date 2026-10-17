"use client";

export default function EscalaError({ reset }: { error: Error; reset: () => void }) {
  return (
    <section>
      <header className="page-head">
        <p className="eyebrow">Semana</p>
        <h1>Es<span>cala</span></h1>
      </header>
      <div className="stage">
        <div className="empty">
          <div>
            <strong>Não foi possível carregar a escala</strong>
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
