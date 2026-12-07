import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora } from "@/lib/datas";
import { BotaoEquipe } from "./BotaoEquipe";

type Conta = { id: string; email: string; criado_em: string; ultimo_acesso: string | null; papel: "tecnico" | "professor" | null; eu: boolean };

const PAPEL = { tecnico: "Administrador técnico", professor: "Professor" } as const;

export default async function Equipe() {
  const supabase = await exigirTecnico();
  const { data } = await supabase.rpc("equipe_listar");
  const contas = (data ?? []) as Conta[];
  const pendentes = contas.filter((c) => !c.papel);
  const ativas = contas.filter((c) => c.papel);
  return (
    <>
      <Cabecalho titulo="Equipe" subtitulo="Quem pode entrar no painel" />
      <div className="flex max-w-3xl flex-col gap-6">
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
          <h2 className="titulo text-2xl text-vermelho-texto">Como incluir um professor</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>
              No Supabase, abra <strong className="text-white">Authentication → Users → Add user → Create new user</strong>, informe o
              e-mail do professor e uma senha provisória, com <strong className="text-white">Auto Confirm User</strong> marcado.
            </li>
            <li>Volte aqui: a conta aparece em &quot;Aguardando liberação&quot;. Clique em &quot;Liberar como professor&quot;.</li>
            <li>Entregue a senha provisória pessoalmente. O professor troca a senha em Configurações → Alterar minha senha.</li>
          </ol>
          <p>Ninguém consegue criar conta sozinho: o cadastro público está desligado e toda conta nova precisa da sua liberação.</p>
        </section>
      </div>
    </>
  );
}
