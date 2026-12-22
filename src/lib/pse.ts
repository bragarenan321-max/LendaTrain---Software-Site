// Escala de PSE (0 a 10), como o profissional enviou em 22/12: o NOME é o destaque e a DESCRIÇÃO
// vem abaixo. 3, 5, 7 e 9 não têm nome na escala dele (só descrição). O 0 não está na tabela e fica
// sem texto. Só valores inteiros (decisão do Renan).
export type NivelPse = { valor: number; nome: string | null; descricao: string | null };

export const ESCALA_PSE: NivelPse[] = [
  { valor: 0, nome: null, descricao: null },
  { valor: 1, nome: "Extremamente fácil", descricao: "Pouco ou nenhum esforço" },
  { valor: 2, nome: "Fácil", descricao: "Pouco ou nenhum esforço" },
  { valor: 3, nome: null, descricao: "Esforço leve" },
  { valor: 4, nome: "Relativamente fácil", descricao: "Esforço leve" },
  { valor: 5, nome: null, descricao: "6 a 4 repetições na reserva" },
  { valor: 6, nome: "Relativamente difícil", descricao: "6 a 4 repetições na reserva" },
  { valor: 7, nome: null, descricao: "3 repetições na reserva" },
  { valor: 8, nome: "Difícil", descricao: "2 repetições na reserva" },
  { valor: 9, nome: null, descricao: "1 repetição na reserva" },
  { valor: 10, nome: "Extremamente difícil", descricao: "Não faria mais nenhuma repetição" },
];

export const nivelPse = (valor: number | null | undefined) => ESCALA_PSE.find((p) => p.valor === valor) ?? null;

/** "8 — Difícil" (ou "7 — 3 repetições na reserva" quando o nível não tem nome). */
export function textoPse(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return "—";
  const n = nivelPse(valor);
  const r = n?.nome ?? n?.descricao;
  return r ? `${valor} — ${r}` : String(valor);
}
