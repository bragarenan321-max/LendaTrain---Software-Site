import type { ResultadoOrientacao } from "@/lib/relatorio";

const COR = { atingiu: "text-sucesso", nao: "text-vermelho-texto", sem_registro: "text-amber-300" } as const;
const SINAL = { atingiu: "✓", nao: "✗", sem_registro: "–" } as const;

/** Orientação do profissional para a série e se o aluno atingiu. */
export function SeloOrientacao({ resultado }: { resultado: ResultadoOrientacao }) {
  return (
    <span className="block text-[13px] font-normal text-white">
      Orientação: {resultado.orientacao} · <strong className={COR[resultado.situacao]}>{SINAL[resultado.situacao]} {resultado.texto}</strong>
    </span>
  );
}
