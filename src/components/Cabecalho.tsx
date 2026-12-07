import Link from "next/link";
import type { ReactNode } from "react";

export function Cabecalho({
  titulo,
  trilha,
  acoes,
  subtitulo,
}: {
  titulo: string;
  trilha?: { href: string; rotulo: string }[];
  acoes?: ReactNode;
  subtitulo?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-3">
      {trilha && trilha.length > 0 && (
        <nav aria-label="Trilha" className="flex flex-wrap items-center gap-1.5 text-[13px] text-cinza">
          {trilha.map((t, i) => (
            <span key={t.href} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true">›</span>}
              <Link href={t.href} className="hover:text-white">{t.rotulo}</Link>
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="titulo text-4xl leading-none break-words md:text-5xl">{titulo}</h1>
          {subtitulo && <div className="text-[15px] text-cinza">{subtitulo}</div>}
        </div>
        {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
      </div>
    </header>
  );
}
