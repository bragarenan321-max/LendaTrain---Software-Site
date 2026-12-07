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
