import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { exigirAdmin, papelAtual } from "@/lib/admin";
import { sair } from "@/app/login/actions";
import { MenuAdmin } from "./MenuAdmin";
import { ManterSessao } from "./ManterSessao";

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel LENDATRAIN" } };

export default async function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  await exigirAdmin();
  const papel = await papelAtual();
  return (
    <div className="min-h-dvh bg-[#0b0b0b] md:grid md:grid-cols-[232px_1fr]">
      <ManterSessao />
      <aside className="border-b border-linha bg-preto md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:flex-col md:items-start md:px-5 md:py-6">
          <Link href="/admin" aria-label="Início do painel">
            <Logo largura={128} prioridade />
          </Link>
          <form action={sair} className="md:hidden">
            <button type="submit" className="text-sm text-cinza hover:text-white">Sair</button>
          </form>
        </div>
        <MenuAdmin tecnico={papel === "tecnico"} />
        <p className="hidden px-5 pt-4 text-xs text-cinza md:block">{papel === "tecnico" ? "Administrador técnico" : "Professor"}</p>
        <form action={sair} className="mt-auto hidden px-5 py-6 md:block">
          <button type="submit" className="text-sm text-cinza hover:text-white">Sair do painel</button>
        </form>
      </aside>
      <main className="min-w-0 px-4 py-6 md:px-10 md:py-8">{children}</main>
    </div>
  );
}
