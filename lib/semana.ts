import { DIAS, type DiaSemana } from "@/lib/configuracao";

const FUSO = "America/Sao_Paulo";

export type DiaDaSemana = {
  dia: DiaSemana;
  iso: string;
  numero: number;
  extenso: string;
  hoje: boolean;
};

export function montarSemana(agora: Date): DiaDaSemana[] {
  const hoje = isoNoFuso(agora);
  return montarSemanaDoInicio(inicioDaSemana(hoje), hoje);
}

export function isoDeHoje(agora: Date) {
  return isoNoFuso(agora);
}

export function inicioDaSemanaAtual(agora: Date) {
  return inicioDaSemana(isoNoFuso(agora));
}

export function montarSemanaDoInicio(inicioIso: string, hojeIso: string): DiaDaSemana[] {
  const inicio = dataUtc(inicioIso);

  return DIAS.map((dia, index) => {
    const data = new Date(inicio);
    data.setUTCDate(inicio.getUTCDate() + index);
    const iso = isoUtc(data);

    return {
      dia,
      iso,
      numero: data.getUTCDate(),
      extenso: new Intl.DateTimeFormat("pt-BR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(data),
      hoje: iso === hojeIso,
    };
  });
}

export function deslocarInicio(inicioIso: string, semanas: number) {
  const data = dataUtc(inicioIso);
  data.setUTCDate(data.getUTCDate() + semanas * 7);
  return isoUtc(data);
}

export function diferencaEmSemanas(de: string, ate: string) {
  const ms = dataUtc(ate).getTime() - dataUtc(de).getTime();
  return Math.round(ms / (7 * 24 * 60 * 60 * 1000));
}

export function ehSegunda(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const data = dataUtc(iso);
  return isoUtc(data) === iso && data.getUTCDay() === 1;
}

export function inicioDaSemanaIso(iso: string) {
  return inicioDaSemana(iso);
}

export function diaDaData(iso: string): DiaSemana {
  const indice = dataUtc(iso).getUTCDay();
  return indice === 0 ? "Domingo" : DIAS[indice - 1];
}

function inicioDaSemana(iso: string) {
  return isoUtc(inicioNaSegunda(dataUtc(iso)));
}

function isoNoFuso(data: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(data);
}

function dataUtc(iso: string) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function inicioNaSegunda(data: Date) {
  const dia = data.getUTCDay();
  const distancia = dia === 0 ? 6 : dia - 1;
  const inicio = new Date(data);
  inicio.setUTCDate(data.getUTCDate() - distancia);
  return inicio;
}

function isoUtc(data: Date) {
  const ano = data.getUTCFullYear();
  const mes = String(data.getUTCMonth() + 1).padStart(2, "0");
  const dia = String(data.getUTCDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}
