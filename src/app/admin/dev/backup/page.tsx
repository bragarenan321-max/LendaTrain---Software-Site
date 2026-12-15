import type { Metadata } from "next";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { AbasDev } from "../AbasDev";
import { TABELAS_BACKUP } from "./tabelas";

export const metadata: Metadata = { title: "Dev · Backup" };

export default async function DevBackup() {
  await exigirTecnico();
  return (
    <>
      <Cabecalho titulo="Dev" subtitulo="Cópia de segurança dos dados" />
      <AbasDev atual="/admin/dev/backup" />
      <div className="flex max-w-3xl flex-col gap-6">
        <section className="cartao-admin flex flex-col gap-3">
          <h2 className="titulo text-2xl text-vermelho-texto">Backup completo</h2>
          <p className="text-sm text-cinza">
            O plano gratuito do Supabase não faz backup automático. Baixe este arquivo de vez em quando (sugestão: toda segunda-feira) e guarde no
            Google Drive. Ele tem todos os alunos, fichas, treinos, biblioteca e histórico de treinos. Senhas e códigos de acesso não vão no arquivo.
          </p>
          <div>
            <a href="/admin/dev/backup/baixar?formato=json" className="botao-primario" download>Baixar backup completo (.json)</a>
          </div>
        </section>
        <section className="cartao-admin flex flex-col gap-3">
          <h2 className="titulo text-2xl text-vermelho-texto">Planilhas (abrem no Excel ou Google Planilhas)</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {Object.entries(TABELAS_BACKUP).map(([k, t]) => (
              <li key={k}>
                <a href={`/admin/dev/backup/baixar?formato=csv&tabela=${k}`} className="botao-secundario w-full justify-start" download>
                  {t.rotulo} (.csv)
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
