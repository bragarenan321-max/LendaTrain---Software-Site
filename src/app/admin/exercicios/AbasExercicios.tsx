import Link from "next/link";

const ABAS = [
  { href: "/admin/exercicios", rotulo: "Exercícios" },
  { href: "/admin/exercicios/grupos", rotulo: "Grupos de substituição" },
];

export function AbasExercicios({ atual }: { atual: string }) {
  return (
    <nav aria-label="Abas da biblioteca" className="mb-6 flex gap-1 overflow-x-auto border-b border-linha">
      {ABAS.map((a) => (
        <Link key={a.href} href={a.href} aria-current={a.href === atual ? "page" : undefined}
          className={`shrink-0 border-b-2 px-3 py-2.5 text-[15px] font-semibold whitespace-nowrap ${a.href === atual ? "border-vermelho text-white" : "border-transparent text-cinza hover:text-white"}`}>
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}
