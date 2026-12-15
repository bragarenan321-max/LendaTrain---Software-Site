import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { AbasDev } from "../dev/AbasDev";
import { BotaoEquipe } from "./BotaoEquipe";
import { FormNovoProfessor } from "./FormNovoProfessor";

type Conta = { id: string; email: string; criado_em: string; ultimo_acesso: string | null; papel: "tecnico" | "professor" | null; eu: boolean };

const PAPEL = { tecnico: "Dev", professor: "Professor" } as const;

export default async function Equipe() {
  const supabase = await exigirTecnico();
  const { data } = await supabase.rpc("equipe_listar");
  const contas = (data ?? []) as Conta[];
  const pendentes = contas.filter((c) => !c.papel);
  const ativas = contas.filter((c) => c.papel);
  return (
    <>
      <Cabecalho titulo="Dev" subtitulo="Professores: quem pode entrar no painel" />
      <AbasDev atual="/admin/equipe" />
      <div className="flex max-w-3xl flex-col gap-6">
        <section className="cartao-admin">
          <FormNovoProfessor />
        </section>

        {pendentes.length > 0 && (
          <section className="cartao-admin flex flex-col gap-3 border-amber-400/40">
            <h2 className="titulo text-2xl text-vermelho-texto">Aguardando liberação</h2>
            <ul className="flex flex-col divide-y divide-linha">
              {pendentes.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold break-all">{c.email}</p>
                    <p className="text-[13px] text-cinza">Conta criada em {formatarDataHora(c.criado_em)}</p>
                  </div>
                  <BotaoEquipe acao="liberar" userId={c.id} email={c.email} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="cartao-admin flex flex-col gap-3">
          <h2 className="titulo text-2xl text-vermelho-texto">Com acesso ao painel</h2>
          <ul className="flex flex-col divide-y divide-linha">
            {ativas.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold break-all">
                    {c.email} {c.eu && <span className="text-cinza">(você)</span>}
                  </p>
                  <p className="text-[13px] text-cinza">
                    {PAPEL[c.papel!]} · último acesso: {c.ultimo_acesso ? formatarDataHora(c.ultimo_acesso) : "nunca"}
                  </p>
                </div>
                {c.papel === "professor" && <BotaoEquipe acao="remover" userId={c.id} email={c.email} />}
              </li>
            ))}
          </ul>
        </section>

        <section className="cartao-admin flex flex-col gap-2 text-sm text-cinza">
          <h2 className="titulo text-2xl text-vermelho-texto">Como funciona</h2>
          <p>
            Professor criado aqui já entra no painel com o e-mail e a senha provisória. Ele vê e edita alunos, treinos, biblioteca e
            histórico, mas não vê a área Dev. Ninguém consegue criar conta sozinho: o cadastro público está desligado.
          </p>
          <p>Contas criadas direto no Supabase aparecem em “Aguardando liberação” até você liberar.</p>
        </section>
      </div>
    </>
  );
}
