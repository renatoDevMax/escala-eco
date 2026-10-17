"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { removerColaborador, salvarColaborador } from "@/app/colaboradores/actions";
import {
  FUNCOES,
  validarColaborador,
  type Colaborador,
  type Funcao,
} from "@/lib/colaborador";

type Draft = {
  nome: string;
  contato: string;
  funcao: Funcao;
};

const vazio: Draft = { nome: "", contato: "", funcao: "Caixa" };

export function ColaboradoresBoard({ colaboradores }: { colaboradores: Colaborador[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"create" | "edit" | "delete" | null>(null);
  const [editing, setEditing] = useState<Colaborador | null>(null);
  const [draft, setDraft] = useState<Draft>(vazio);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function abrir(next: HTMLDialogElement | null) {
    dialogRef.current = next;
    if (next && !next.open) next.showModal();
  }

  function fechar() {
    if (pending) return;
    dialogRef.current?.close();
    setMode(null);
    setEditing(null);
    setFormError(null);
  }

  function abrirCriacao() {
    setDraft(vazio);
    setEditing(null);
    setFormError(null);
    setMode("create");
  }

  function abrirEdicao(colaborador: Colaborador) {
    setDraft({
      nome: colaborador.nome,
      contato: colaborador.contato,
      funcao: colaborador.funcao,
    });
    setEditing(colaborador);
    setFormError(null);
    setMode("edit");
  }

  function abrirRemocao(colaborador: Colaborador) {
    setEditing(colaborador);
    setFormError(null);
    setMode("delete");
  }

  async function salvar() {
    const parsed = validarColaborador(draft);
    if (!parsed.ok) {
      setFormError(parsed.message);
      return;
    }

    setPending(true);
    setFormError(null);

    try {
      const result = await salvarColaborador(editing?.id ?? null, parsed.value);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      dialogRef.current?.close();
      setMode(null);
      setEditing(null);
      router.refresh();
    } catch {
      setFormError("Não foi possível salvar. Tente de novo.");
    } finally {
      setPending(false);
    }
  }

  async function remover() {
    if (!editing) return;

    setPending(true);
    setFormError(null);

    try {
      const result = await removerColaborador(editing.id);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      dialogRef.current?.close();
      setMode(null);
      setEditing(null);
      router.refresh();
    } catch {
      setFormError("Não foi possível remover. Tente de novo.");
    } finally {
      setPending(false);
    }
  }

  const total =
    colaboradores.length === 1 ? "1 colaborador" : `${colaboradores.length} colaboradores`;

  return (
    <div className="stage">
      <div className="stage-top">
        <div>
          <h2>Lista</h2>
          <p className="stage-meta">{total}</p>
        </div>
        <button className="btn btn-primary" type="button" onClick={abrirCriacao}>
          Adicionar
        </button>
      </div>

      {colaboradores.length === 0 ? (
        <div className="empty">
          <div>
            <strong>Nenhum colaborador ainda</strong>
            <p>Use Adicionar para cadastrar nome, contato e função.</p>
          </div>
        </div>
      ) : (
        <ul className="person-list">
          {colaboradores.map((colaborador) => (
            <li className="person" key={colaborador.id}>
              <div>
                <p className="person-name">{colaborador.nome}</p>
                <div className="person-meta">
                  <span className={`role role-${colaborador.funcao.toLowerCase()}`}>
                    {colaborador.funcao}
                  </span>
                  <span>{colaborador.contato}</span>
                </div>
              </div>
              <div className="person-actions">
                <button className="btn btn-ghost" type="button" onClick={() => abrirEdicao(colaborador)}>
                  Editar
                </button>
                <button className="btn btn-danger" type="button" onClick={() => abrirRemocao(colaborador)}>
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {mode === "create" || mode === "edit" ? (
        <dialog
          className="sheet"
          ref={abrir}
          onCancel={(event) => {
            if (pending) event.preventDefault();
          }}
          onClose={() => {
            setMode(null);
            setEditing(null);
            setFormError(null);
          }}
        >
          <form
            className="sheet-body"
            onSubmit={(event) => {
              event.preventDefault();
              void salvar();
            }}
          >
            <p className="eyebrow">{mode === "create" ? "Novo" : "Edição"}</p>
            <h3>{mode === "create" ? "Adicionar colaborador" : "Editar colaborador"}</h3>

            <label className="field">
              <span>Nome</span>
              <input
                autoFocus
                name="nome"
                value={draft.nome}
                maxLength={80}
                autoComplete="name"
                placeholder="Nome completo"
                onChange={(event) => setDraft({ ...draft, nome: event.target.value })}
              />
            </label>

            <label className="field">
              <span>Contato</span>
              <input
                name="contato"
                value={draft.contato}
                maxLength={80}
                autoComplete="tel"
                placeholder="Telefone ou e-mail"
                onChange={(event) => setDraft({ ...draft, contato: event.target.value })}
              />
            </label>

            <fieldset className="field">
              <legend>Função</legend>
              <div className="choices">
                {FUNCOES.map((funcao) => (
                  <label className="choice" key={funcao}>
                    <input
                      type="radio"
                      name="funcao"
                      value={funcao}
                      checked={draft.funcao === funcao}
                      onChange={() => setDraft({ ...draft, funcao })}
                    />
                    <span>{funcao}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {formError ? (
              <p className="form-error" role="alert">
                {formError}
              </p>
            ) : null}

            <div className="sheet-actions">
              <button className="btn btn-ghost" type="button" onClick={fechar} disabled={pending}>
                Cancelar
              </button>
              <button className="btn btn-primary" type="submit" disabled={pending}>
                {pending ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </form>
        </dialog>
      ) : null}

      {mode === "delete" && editing ? (
        <dialog
          className="sheet"
          ref={abrir}
          onCancel={(event) => {
            if (pending) event.preventDefault();
          }}
          onClose={() => {
            setMode(null);
            setEditing(null);
            setFormError(null);
          }}
        >
          <form
            className="sheet-body"
            onSubmit={(event) => {
              event.preventDefault();
              void remover();
            }}
          >
            <p className="eyebrow">Remover</p>
            <h3>Remover {editing.nome}?</h3>
            <p className="sheet-copy">
              {editing.funcao} · {editing.contato}. Essa exclusão sai da lista e do banco.
            </p>
            {formError ? (
              <p className="form-error" role="alert">
                {formError}
              </p>
            ) : null}
            <div className="sheet-actions">
              <button className="btn btn-ghost" type="button" onClick={fechar} disabled={pending}>
                Cancelar
              </button>
              <button className="btn btn-danger" type="submit" disabled={pending}>
                {pending ? "Removendo..." : "Remover"}
              </button>
            </div>
          </form>
        </dialog>
      ) : null}
    </div>
  );
}
