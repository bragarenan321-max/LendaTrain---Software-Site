const FUSO = "America/Sao_Paulo";

export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const DIAS_LONGOS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Dia da semana (0 = domingo) no horário de Brasília. */
export function diaDaSemanaHoje(agora = new Date()): number {
  const nome = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: FUSO }).format(agora);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(nome);
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
}

export function formatarHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" })
    .format(new Date(iso))
    .replace(":", "h");
}

export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  return `${formatarData(iso)} · ${formatarHora(iso)}`;
}

export function duracaoMin(inicio: string, fim: string | null): number | null {
  if (!fim) return null;
  const min = Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60000);
  return min >= 0 ? min : null;
}

/** 45 → "45 min"; 85 → "1 h 25 min". */
export function formatarDuracao(min: number | null | undefined): string {
  if (min === null || min === undefined) return "—";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")} min` : `${h} h`;
}

export function listarDias(dias: number[]): string {
  if (!dias?.length) return "";
  return [...dias].sort().map((d) => DIAS_CURTOS[d]).join(" · ");
}

export function diasAtras(iso: string | null): number | null {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}
