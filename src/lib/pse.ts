// Escala de intensidade LENDATRAIN (PSE 0 a 10). Nomenclatura original, sem substituições.
export const ESCALA_PSE: { valor: number; rotulo: string | null }[] = [
  { valor: 0, rotulo: "Extremamente fácil" },
  { valor: 1, rotulo: null },
  { valor: 2, rotulo: "Fácil" },
  { valor: 3, rotulo: null },
  { valor: 4, rotulo: "Relativamente fácil" },
  { valor: 5, rotulo: null },
  { valor: 6, rotulo: "Relativamente difícil" },
  { valor: 7, rotulo: null },
  { valor: 8, rotulo: "Difícil" },
  { valor: 9, rotulo: null },
  { valor: 10, rotulo: "Extremamente difícil" },
];

export function textoPse(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return "—";
  const item = ESCALA_PSE.find((p) => p.valor === valor);
  return item?.rotulo ? `${valor} — ${item.rotulo}` : String(valor);
}

/**
 * Descrição do esforço percebido de cada valor (tabela enviada pelo profissional em 21/12).
 * "intensidade" é o nome da escala LENDATRAIN acima (nos ímpares, fica "entre" os vizinhos);
 * "descricao" é o texto da tabela: repetições na reserva.
 * A tabela também tem 7,5 / 8,5 / 9,5; o registro hoje aceita só valores inteiros.
 */
export const EXPLICACAO_PSE: Record<number, { intensidade: string; descricao: string }> = {
  0: { intensidade: "Extremamente fácil", descricao: "Pouco ou nenhum esforço" },
  1: { intensidade: "Entre extremamente fácil e fácil", descricao: "Pouco ou nenhum esforço" },
  2: { intensidade: "Fácil", descricao: "Pouco ou nenhum esforço" },
  3: { intensidade: "Entre fácil e relativamente fácil", descricao: "Esforço leve" },
  4: { intensidade: "Relativamente fácil", descricao: "Esforço leve" },
  5: { intensidade: "Entre relativamente fácil e relativamente difícil", descricao: "4 a 6 repetições na reserva" },
  6: { intensidade: "Relativamente difícil", descricao: "4 a 6 repetições na reserva" },
  7: { intensidade: "Entre relativamente difícil e difícil", descricao: "3 repetições na reserva" },
  8: { intensidade: "Difícil", descricao: "2 repetições na reserva" },
  9: { intensidade: "Entre difícil e extremamente difícil", descricao: "1 repetição na reserva" },
  10: { intensidade: "Extremamente difícil", descricao: "Esforço máximo" },
};

export const AVISO_PSE_ACIMA =
  "Seu esforço percebido está acima do planejado pelo profissional. Considere reduzir a carga para manter a intensidade dentro da orientação prescrita.";
