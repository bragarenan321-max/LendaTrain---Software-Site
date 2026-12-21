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
 * Explicação de cada valor da MESMA escala acima (0 a 10, com os rótulos LENDATRAIN nos pares).
 * Os ímpares não ganham nome novo: ficam "entre" os rótulos vizinhos.
 */
export const EXPLICACAO_PSE: Record<number, { intensidade: string; sensacao: string; explicacao: string }> = {
  0: { intensidade: "Extremamente fácil", sensacao: "Nenhum esforço, como em repouso.", explicacao: "O exercício não exigiu praticamente nada de você." },
  1: { intensidade: "Entre extremamente fácil e fácil", sensacao: "Esforço quase imperceptível.", explicacao: "Movimento muito leve, daria para repetir muitas e muitas vezes." },
  2: { intensidade: "Fácil", sensacao: "Leve, respiração tranquila.", explicacao: "Você faz sem esforço e conversa normalmente." },
  3: { intensidade: "Entre fácil e relativamente fácil", sensacao: "Leve, começa a sentir o músculo trabalhar.", explicacao: "Ainda confortável, mas já percebe o exercício." },
  4: { intensidade: "Relativamente fácil", sensacao: "Moderado, ainda confortável.", explicacao: "Exige atenção, mas sobram muitas repetições no tanque." },
  5: { intensidade: "Entre relativamente fácil e relativamente difícil", sensacao: "Moderado, respiração mais forte.", explicacao: "Ponto de equilíbrio: começa a ficar desafiador." },
  6: { intensidade: "Relativamente difícil", sensacao: "Desafiador, precisa de concentração.", explicacao: "As últimas repetições pedem esforço, mas ainda daria para fazer várias a mais." },
  7: { intensidade: "Entre relativamente difícil e difícil", sensacao: "Pesado, ritmo das repetições cai no final.", explicacao: "Ainda sobram algumas repetições com boa técnica." },
  8: { intensidade: "Difícil", sensacao: "Muito pesado, esforço alto.", explicacao: "Sobram poucas repetições antes de não conseguir mais com boa técnica." },
  9: { intensidade: "Entre difícil e extremamente difícil", sensacao: "Quase no limite.", explicacao: "No máximo mais uma repetição seria possível." },
  10: { intensidade: "Extremamente difícil", sensacao: "Esforço máximo, no limite.", explicacao: "Não daria para fazer nem mais uma repetição." },
};

export const AVISO_PSE_ACIMA =
  "Seu esforço percebido está acima do planejado pelo profissional. Considere reduzir a carga para manter a intensidade dentro da orientação prescrita.";
