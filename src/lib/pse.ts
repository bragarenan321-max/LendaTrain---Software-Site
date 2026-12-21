// Escala de PSE (0 a 10). Descrição do Esforço Percebido EXATAMENTE como na tabela do profissional
// (enviada em 21/12). A tabela vai de 1 a 10 e também tem 7,5 / 8,5 / 9,5; aqui só os inteiros
// (decisão do Renan). O 0 não está na tabela e fica sem texto.
export const ESCALA_PSE: { valor: number; rotulo: string | null }[] = [
  { valor: 0, rotulo: null },
  { valor: 1, rotulo: "Pouco ou Nenhum Esforço" },
  { valor: 2, rotulo: "Pouco ou Nenhum Esforço" },
  { valor: 3, rotulo: "Esforço Leve" },
  { valor: 4, rotulo: "Esforço Leve" },
  { valor: 5, rotulo: "4 a 6 repetições na reserva" },
  { valor: 6, rotulo: "4 a 6 repetições na reserva" },
  { valor: 7, rotulo: "3 repetições na reserva" },
  { valor: 8, rotulo: "2 repetições na reserva" },
  { valor: 9, rotulo: "1 repetição na reserva" },
  { valor: 10, rotulo: "Esforço máximo" },
];

export const rotuloPse = (valor: number) => ESCALA_PSE.find((p) => p.valor === valor)?.rotulo ?? null;

export function textoPse(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return "—";
  const r = rotuloPse(valor);
  return r ? `${valor} — ${r}` : String(valor);
}

export const AVISO_PSE_ACIMA =
  "Seu esforço percebido está acima do planejado pelo profissional. Considere reduzir a carga para manter a intensidade dentro da orientação prescrita.";
