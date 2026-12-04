import { diaDaData, inicioDaSemanaAtual, inicioDaSemanaIso, deslocarInicio, isoDeHoje } from "@/lib/semana";
import type { DiaSemana } from "@/lib/configuracao";

const HORIZONTE_SEMANAS = 104;
const MESES_ATRAS = 24;

export type DiaDoMes = {
  iso: string;
  dia: DiaSemana;
  rotulo: string;
  hoje: boolean;
  inicioSemana: string;
};

export function ehMes(valor: string) {
  if (!/^\d{4}-\d{2}$/.test(valor)) return false;
  const mes = Number(valor.slice(5));
  return mes >= 1 && mes <= 12;
}

export function mesDeHoje(agora: Date) {
  return isoDeHoje(agora).slice(0, 7);
}

export function deslocarMes(mes: string, delta: number) {
  const [ano, numero] = mes.split("-").map(Number);
  const data = new Date(Date.UTC(ano, numero - 1 + delta, 1));
  const anoNovo = data.getUTCFullYear();
  const mesNovo = String(data.getUTCMonth() + 1).padStart(2, "0");
  return `${anoNovo}-${mesNovo}`;
}

export function limitarMes(pedido: string | undefined, agora: Date) {
  const atual = mesDeHoje(agora);
  const minimo = deslocarMes(atual, -MESES_ATRAS);
  const maximo = mesDeHoje(new Date(`${deslocarInicio(inicioDaSemanaAtual(agora), HORIZONTE_SEMANAS)}T12:00:00Z`));
  const escolhido = pedido && ehMes(pedido) ? pedido : atual;
  if (escolhido < minimo) return minimo;
  if (escolhido > maximo) return maximo;
  return escolhido;
}

export function diasDoMes(mes: string, hojeIso: string): DiaDoMes[] {
  const [ano, numero] = mes.split("-").map(Number);
  const total = new Date(Date.UTC(ano, numero, 0)).getUTCDate();
  const dias: DiaDoMes[] = [];

  for (let dia = 1; dia <= total; dia += 1) {
    const iso = `${mes}-${String(dia).padStart(2, "0")}`;
    dias.push({
      iso,
      dia: diaDaData(iso),
      rotulo: `${String(dia).padStart(2, "0")}/${String(numero).padStart(2, "0")}`,
      hoje: iso === hojeIso,
      inicioSemana: inicioDaSemanaIso(iso),
    });
  }

  return dias;
}

export function rotuloDoMes(mes: string) {
  const [ano, numero] = mes.split("-").map(Number);
  const texto = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(ano, numero - 1, 1)));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function caminhoEscala(input: { semana?: string; hojeInicio: string; mes?: string; mesDeHoje: string }) {
  const busca = new URLSearchParams();
  if (input.semana && input.semana !== input.hojeInicio) busca.set("semana", input.semana);
  if (input.mes && input.mes !== input.mesDeHoje) busca.set("mes", input.mes);
  const consulta = busca.toString();
  return consulta ? `/escala?${consulta}` : "/escala";
}
