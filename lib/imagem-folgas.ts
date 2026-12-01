import type { Funcao } from "@/lib/colaborador";
import type { DiaUtil } from "@/lib/folgas";
import { deslocarInicio, montarSemanaDoInicio, type DiaDaSemana } from "@/lib/semana";

type Pessoa = { id: string; nome: string; funcao: Funcao };

const siglas: Record<DiaDaSemana["dia"], string> = {
  Segunda: "Seg",
  Terça: "Ter",
  Quarta: "Qua",
  Quinta: "Qui",
  Sexta: "Sex",
  Sábado: "Sáb",
  Domingo: "Dom",
};

export async function baixarQuadroSemana(input: {
  colaboradores: Pessoa[];
  semana: DiaDaSemana[];
  folgas: Record<string, DiaUtil | null>;
  passo: number;
  tamanho: number;
  passoExterno: number;
  tamanhoExterno: number;
}) {
  await document.fonts.ready;
  const periodo = rotuloSemana(input.semana);
  const canvas = desenharQuadro({ ...input, periodo });
  baixar(canvas, `quadro-folgas-${arquivo(periodo)}.png`);
}

export async function baixarFolgasColaborador(input: {
  colaborador: Pessoa;
  origem: string;
  tamanho: number;
  linha: DiaUtil[];
}) {
  await document.fonts.ready;
  const canvas = desenharLista(input);
  baixar(canvas, `folgas-${arquivo(input.colaborador.nome)}.png`);
}

function desenharQuadro(input: {
  colaboradores: Pessoa[];
  semana: DiaDaSemana[];
  folgas: Record<string, DiaUtil | null>;
  passo: number;
  tamanho: number;
  passoExterno: number;
  tamanhoExterno: number;
  periodo: string;
}) {
  const nomeLargura = 280;
  const diaLargura = 108;
  const margem = 36;
  const titulo = 118;
  const cabecalho = 76;
  const linha = 64;
  const largura = margem * 2 + nomeLargura + diaLargura * 7;
  const altura = margem + titulo + cabecalho + Math.max(input.colaboradores.length, 1) * linha + margem;
  const { ctx, canvas } = criar(largura, altura);

  ctx.fillStyle = "#06050c";
  ctx.fillRect(0, 0, largura, altura);
  ctx.fillStyle = "#f7f4ff";
  ctx.font = "700 34px Syne, Outfit, sans-serif";
  ctx.fillText("Quadro de folgas", margem, margem + 38);
  ctx.fillStyle = "#8d88a6";
  ctx.font = "600 18px Outfit, sans-serif";
  const ciclo = legendaCiclo(input);
  ctx.fillText(`${input.periodo}${ciclo}`, margem, margem + 72);

  const topo = margem + titulo;
  faixa(ctx, margem, topo, largura - margem * 2, cabecalho, "#12101c");
  ctx.textAlign = "center";
  input.semana.forEach((dia, indice) => {
    const x = margem + nomeLargura + indice * diaLargura + diaLargura / 2;
    ctx.fillStyle = "#8d88a6";
    ctx.font = "700 13px Outfit, sans-serif";
    ctx.fillText(siglas[dia.dia].toUpperCase(), x, topo + 30);
    ctx.fillStyle = "#f7f4ff";
    ctx.font = "700 24px Syne, Outfit, sans-serif";
    ctx.fillText(String(dia.numero), x, topo + 56);
  });

  input.colaboradores.forEach((pessoa, indice) => {
    const y = topo + cabecalho + indice * linha;
    const externo = pessoa.funcao === "Motorista";
    if (externo) faixa(ctx, margem, y, largura - margem * 2, linha, "rgba(221,212,255,0.09)");
    else if (indice % 2 === 0) faixa(ctx, margem, y, largura - margem * 2, linha, "rgba(255,255,255,0.025)");
    if (externo && input.colaboradores[indice - 1]?.funcao !== "Motorista") {
      ctx.fillStyle = "rgba(221,212,255,0.55)";
      ctx.fillRect(margem, y, largura - margem * 2, 2);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#f7f4ff";
    ctx.font = "650 18px Syne, Outfit, sans-serif";
    ctx.fillText(cortar(ctx, pessoa.nome, nomeLargura - 28), margem + 16, y + 28);
    ctx.font = "700 11px Outfit, sans-serif";
    ctx.fillStyle = corFuncao(pessoa.funcao);
    ctx.fillText(pessoa.funcao.toUpperCase(), margem + 16, y + 48);

    input.semana.forEach((dia, coluna) => {
      const folga = dia.dia === "Domingo" || input.folgas[pessoa.id] === dia.dia;
      const x = margem + nomeLargura + coluna * diaLargura;
      ctx.textAlign = "center";
      ctx.font = "700 12px Outfit, sans-serif";
      ctx.fillStyle = folga ? "#ff4ad2" : "rgba(141,136,166,0.85)";
      ctx.fillText(folga ? "FOLGA" : "TRABALHO", x + diaLargura / 2, y + 36);
    });
  });

  ctx.textAlign = "left";
  return canvas;
}

function desenharLista(input: { colaborador: Pessoa; origem: string; tamanho: number; linha: DiaUtil[] }) {
  const margem = 36;
  const largura = 920;
  const cabecalho = 150;
  const linhaAltura = 72;
  const total = Math.max(input.tamanho, input.linha.length, 1);
  const altura = margem + cabecalho + total * linhaAltura + margem;
  const { ctx, canvas } = criar(largura, altura);

  ctx.fillStyle = "#06050c";
  ctx.fillRect(0, 0, largura, altura);
  ctx.fillStyle = "#f7f4ff";
  ctx.font = "700 34px Syne, Outfit, sans-serif";
  ctx.fillText("Tabela de folgas", margem, margem + 38);
  ctx.font = "700 26px Syne, Outfit, sans-serif";
  ctx.fillText(input.colaborador.nome, margem, margem + 78);
  ctx.fillStyle = corFuncao(input.colaborador.funcao);
  ctx.font = "700 14px Outfit, sans-serif";
  ctx.fillText(input.colaborador.funcao.toUpperCase(), margem, margem + 104);
  ctx.fillStyle = "#8d88a6";
  ctx.font = "600 16px Outfit, sans-serif";
  ctx.fillText(input.tamanho > 0 ? `${input.tamanho} semanas na sequência` : "Sem sequência calculada", margem, margem + 130);

  for (let indice = 0; indice < total; indice += 1) {
    const y = margem + cabecalho + indice * linhaAltura;
    if (indice % 2 === 0) faixa(ctx, margem, y, largura - margem * 2, linhaAltura, "rgba(255,255,255,0.025)");
    const inicio = deslocarInicio(input.origem, indice);
    const semana = montarSemanaDoInicio(inicio, inicio);
    const dia = input.linha[indice];
    ctx.fillStyle = "#3ef6e4";
    ctx.font = "700 16px Outfit, sans-serif";
    ctx.fillText(`Semana ${indice + 1}${input.tamanho > 0 ? ` de ${input.tamanho}` : ""}`, margem + 16, y + 30);
    ctx.fillStyle = "#f7f4ff";
    ctx.font = "600 18px Outfit, sans-serif";
    ctx.fillText(rotuloSemana(semana), margem + 220, y + 30);
    ctx.fillStyle = "#ff4ad2";
    ctx.font = "700 18px Outfit, sans-serif";
    ctx.fillText(textoDaFolga(dia), margem + 16, y + 54);
  }

  return canvas;
}

function legendaCiclo(input: { passo: number; tamanho: number; passoExterno: number; tamanhoExterno: number }) {
  if (input.tamanho > 0 && input.tamanhoExterno > 0) {
    return ` · Interno ${input.passo} de ${input.tamanho} · Externo ${input.passoExterno} de ${input.tamanhoExterno}`;
  }
  if (input.tamanho > 0) return ` · Semana ${input.passo} de ${input.tamanho}`;
  if (input.tamanhoExterno > 0) return ` · Externo ${input.passoExterno} de ${input.tamanhoExterno}`;
  return "";
}

function textoDaFolga(dia: DiaUtil | undefined) {
  if (!dia) return "Folga no domingo";
  const util = dia === "Sábado" ? "no sábado" : `na ${dia.toLowerCase()}`;
  return `Folga ${util} e no domingo`;
}

function criar(largura: number, altura: number) {
  const escala = 2;
  const canvas = document.createElement("canvas");
  canvas.width = largura * escala;
  canvas.height = altura * escala;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível gerar a imagem.");
  ctx.scale(escala, escala);
  return { canvas, ctx };
}

function faixa(ctx: CanvasRenderingContext2D, x: number, y: number, largura: number, altura: number, cor: string) {
  ctx.fillStyle = cor;
  ctx.fillRect(x, y, largura, altura);
}

function corFuncao(funcao: Funcao) {
  if (funcao === "Caixa") return "#9dfff6";
  if (funcao === "Motorista") return "#ddd4ff";
  return "#ffc4ef";
}

function cortar(ctx: CanvasRenderingContext2D, texto: string, limite: number) {
  if (ctx.measureText(texto).width <= limite) return texto;
  let curto = texto;
  while (curto.length > 1 && ctx.measureText(`${curto}…`).width > limite) curto = curto.slice(0, -1);
  return `${curto}…`;
}

function rotuloSemana(semana: DiaDaSemana[]) {
  const inicio = semana[0];
  const fim = semana[6];
  if (inicio.iso.slice(0, 7) === fim.iso.slice(0, 7)) return `${inicio.numero} a ${fim.extenso}`;
  return `${inicio.extenso} a ${fim.extenso}`;
}

function arquivo(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function baixar(canvas: HTMLCanvasElement, nome: string) {
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = nome;
  link.click();
}
