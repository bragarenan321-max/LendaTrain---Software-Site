"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/admin", rotulo: "Início", exato: true },
  { href: "/admin/alunos", rotulo: "Alunos" },
  { href: "/admin/exercicios", rotulo: "Biblioteca de exercícios" },
  { href: "/admin/sessoes", rotulo: "Histórico de sessões" },
  { href: "/admin/configuracoes", rotulo: "Configurações" },
];

export function MenuAdmin({ tecnico, feedbacksNovos = 0 }: { tecnico: boolean; feedbacksNovos?: number }) {
  const caminho = usePathname();
  const ativo = (href: string, exato?: boolean) =>
    exato ? caminho === href : caminho === href || caminho.startsWith(href + "/") ||
      (href === "/admin/dev" && caminho.startsWith("/admin/equipe")) ||
      (href === "/admin/alunos" && (caminho.startsWith("/admin/fichas") || caminho.startsWith("/admin/treinos")));
  return (
    <nav aria-label="Menu do painel" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:px-3 md:pb-0">
      {(tecnico ? [...ITENS, { href: "/admin/dev", rotulo: "Dev", exato: false }] : ITENS).map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={ativo(i.href, i.exato) ? "page" : undefined}
          className={`shrink-0 rounded-lg px-3 py-2.5 text-[15px] font-medium whitespace-nowrap transition-colors ${
            ativo(i.href, i.exato) ? "bg-vermelho text-white" : "text-cinza hover:bg-superficie hover:text-white"
          }`}
        >
          {i.rotulo}
          {i.href === "/admin/dev" && feedbacksNovos > 0 && (
            <span className="ml-2 rounded-full bg-white px-1.5 py-0.5 text-[11px] font-bold text-black" aria-label={`${feedbacksNovos} feedbacks novos`}>
              {feedbacksNovos}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
