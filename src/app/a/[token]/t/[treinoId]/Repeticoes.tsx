/** Faixa de repetições em destaque (fonte dos títulos), ex.: "8 a 10 REPS". */
export function textoReps(r: string | null | undefined) {
  const t = (r ?? "").trim();
  if (!t) return null;
  return { faixa: t.replace(/\s*reps?\.?$|\s*repeti[çc](ão|ões)$/i, ""), sufixo: "reps" };
}

export function FaixaReps({ valor, tamanho = "serie" }: { valor: string | null | undefined; tamanho?: "serie" | "exercicio" }) {
  const r = textoReps(valor);
  if (!r) return null;
  if (tamanho === "exercicio")
    return (
      <p className="titulo shrink-0 leading-none whitespace-nowrap">
        <span className="text-[34px]">{r.faixa}</span> <span className="text-[18px]">{r.sufixo}</span>
      </p>
    );
  return (
    <span
      className="titulo shrink-0 rounded-xl border-2 border-vermelho bg-vermelho/15 px-3 py-1 leading-none text-white"
     
    >
      <span className="sr-only">Meta: </span>
      <span className="text-[26px]">{r.faixa}</span> <span className="text-[15px] text-vermelho-texto">{r.sufixo}</span>
    </span>
  );
}
