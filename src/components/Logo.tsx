/* eslint-disable @next/next/no-img-element */
// Logo original LENDATRAIN, sem alterações. Sempre sobre fundo preto.
export function Logo({ largura = 132, className = "", prioridade = false }: { largura?: number; className?: string; prioridade?: boolean }) {
  const altura = Math.round((largura * 470) / 728);
  return (
    <img
      src={largura > 280 ? "/marca/logo-600.webp" : "/marca/logo-280.webp"}
      alt="LENDATRAIN"
      width={largura}
      height={altura}
      className={className}
      fetchPriority={prioridade ? "high" : "auto"}
      decoding="async"
    />
  );
}
