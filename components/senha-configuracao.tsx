"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

const SENHA = "loja2016";

export function SenhaConfiguracao({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [liberado, setLiberado] = useState(false);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || liberado) return;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input")?.focus();
  }, [liberado]);

  function confirmar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (senha !== SENHA) {
      setErro("Senha incorreta.");
      return;
    }
    setErro(null);
    dialogRef.current?.close();
    setLiberado(true);
  }

  if (liberado) return children;

  return (
    <dialog
      className="sheet"
      ref={dialogRef}
      aria-labelledby="senha-configuracao-titulo"
      onCancel={(event) => event.preventDefault()}
    >
      <form className="sheet-body" onSubmit={confirmar}>
        <p className="eyebrow">Acesso</p>
        <h3 id="senha-configuracao-titulo">Senha da configuração</h3>
        <p className="sheet-copy">Digite a senha para ver e alterar a configuração.</p>
        <label className="field">
          <span>Senha</span>
          <input
            autoFocus
            type="password"
            name="senha"
            value={senha}
            autoComplete="current-password"
            onChange={(event) => {
              setSenha(event.target.value);
              if (erro) setErro(null);
            }}
          />
        </label>
        {erro ? (
          <p className="form-error" role="alert">
            {erro}
          </p>
        ) : null}
        <div className="sheet-actions">
          <button className="btn btn-primary" type="submit">
            Entrar
          </button>
        </div>
      </form>
    </dialog>
  );
}
