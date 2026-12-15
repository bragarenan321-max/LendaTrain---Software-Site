import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { exigirTecnico } from "@/lib/admin";
import { formatarDataHora, formatarDuracao } from "@/lib/datas";
import { AbasDev } from "./AbasDev";
import { BotaoSessaoDev } from "./BotaoSessaoDev";

export const metadata: Metadata = { title: "Dev" };

type Item = Record<string, string | number | null>;
type Resumo = {
  treinos: { id: string; aluno: string; treino: string; minutos: number; quando: string }[];
  em_andamento: number;
  alunos_distintos: number;
  feedbacks_novos: number;
  erros: number;
  alteracoes: number;
  acessos_painel: number;
};
type Diagnostico = {
  gerado_em: string;
  numeros: Record<string, number | null>;
  plano_gratuito: { banco_mb: number; banco_limite_mb: number; arquivos_mb: number; arquivos_limite_mb: number };
  alertas: Record<string, Item[]>;
};

const NUMEROS: [string, string][] = [
  ["alunos_ativos", "Alunos ativos"],
  ["alunos_com_senha", "Já criaram senha"],
  ["professores", "Professores"],
  ["fichas_ativas", "Fichas ativas"],
  ["treinos", "Treinos cadastrados"],
  ["exercicios_biblioteca", "Exercícios na biblioteca"],
  ["sessoes_hoje", "Treinos finalizados hoje"],
  ["sessoes_7_dias", "Treinos nos últimos 7 dias"],
  ["sessoes_em_andamento", "Treinos em andamento agora"],
  ["sessoes_finalizadas", "Treinos finalizados (total)"],
  ["erros_24h", "Erros nas últimas 24 h"],
];

export default async function PaginaDev() {
  const supabase = await exigirTecnico();
  const [{ data, error }, { data: resumoDados }] = await Promise.all([supabase.rpc("dev_diagnostico"), supabase.rpc("dev_resumo_dia")]);
  const r = (resumoDados ?? null) as unknown as Resumo | null;
  if (error || !data) {
    return (
      <>
        <Cabecalho titulo="Dev" subtitulo="Área técnica" />
        <AbasDev atual="/admin/dev" />
        <p className="cartao-admin text-vermelho-texto">Não foi possível carregar o diagnóstico: {error?.message ?? "sem resposta"}</p>
      </>
    );
  }
  const d = data as unknown as Diagnostico;
  const n = d.numeros;
  const al = d.alertas;
  const media = n.duracao_media_7_dias;

  const blocos: { chave: string; titulo: string; explica: string; linha: (i: Item) => React.ReactNode; grave?: boolean }[] = [
    {
      chave: "sessoes_esquecidas",
      titulo: "Treinos iniciados e não finalizados",
      explica: "Iniciados há mais de 4 h sem nenhuma anotação nova. O aluno provavelmente esqueceu de tocar em “Finalizar treino”.",
      grave: true,
      linha: (i) => (
        <>
          <Link href={`/admin/sessoes/${i.id}`} className="hover:text-white">
            <strong className="text-white">{i.aluno}</strong> · {i.treino} · iniciado em {formatarDataHora(String(i.quando))}
          </Link>
          <BotaoSessaoDev id={String(i.id)} acao="encerrar" />
        </>
      ),
    },
    {
      chave: "sessoes_longas",
      titulo: "Treinos com duração acima de 3 h",
      explica: "Quase sempre são registros de antes da correção do cronômetro (contava desde a abertura do treino).",
      linha: (i) => (
        <>
          <Link href={`/admin/sessoes/${i.id}`} className="hover:text-white">
            <strong className="text-white">{i.aluno}</strong> · {i.treino} · {formatarDuracao(Number(i.minutos))} · {formatarDataHora(String(i.quando))}
          </Link>
          <BotaoSessaoDev id={String(i.id)} acao="corrigir" />
        </>
      ),
    },
    {
      chave: "alunos_sem_ficha",
      titulo: "Alunos ativos sem ficha ativa",
      explica: "Esses alunos entram e não veem nenhum treino.",
      grave: true,
      linha: (i) => <Link href={`/admin/alunos/${i.id}`} className="hover:text-white"><strong className="text-white">{i.nome}</strong></Link>,
    },
    {
      chave: "alunos_sem_email",
      titulo: "Alunos ativos sem e-mail",
      explica: "Sem e-mail o aluno não consegue entrar pelo /aluno.",
      grave: true,
      linha: (i) => <Link href={`/admin/alunos/${i.id}`} className="hover:text-white"><strong className="text-white">{i.nome}</strong></Link>,
    },
    {
      chave: "treinos_vazios",
      titulo: "Treinos sem exercícios (em fichas ativas)",
      explica: "O aluno abre e encontra o treino vazio.",
      linha: (i) => (
        <Link href={`/admin/treinos/${i.id}`} className="hover:text-white"><strong className="text-white">{i.aluno}</strong> · {i.treino}</Link>
      ),
    },
    {
      chave: "exercicios_sem_series",
      titulo: "Exercícios sem séries planejadas",
      explica: "O aluno não tem onde anotar carga e repetições desse exercício.",
      linha: (i) => (
        <Link href={`/admin/treinos/${i.treino_id}`} className="hover:text-white">
          <strong className="text-white">{i.aluno}</strong> · {i.treino} · {i.exercicio}
        </Link>
      ),
    },
    {
      chave: "logins_bloqueados",
      titulo: "Logins de aluno bloqueados agora",
      explica: "5 tentativas erradas seguidas bloqueiam por 15 minutos. Muitos bloqueios podem indicar alguém tentando adivinhar senhas.",
      grave: true,
      linha: (i) => <span><strong className="text-white">{i.email}</strong> · {i.falhas} falhas · até {formatarDataHora(String(i.ate))}</span>,
    },
    {
      chave: "contas_sem_papel",
      titulo: "Contas do painel aguardando liberação",
      explica: "Existem no login, mas ainda não podem entrar no painel.",
      linha: (i) => <Link href="/admin/equipe" className="hover:text-white"><strong className="text-white">{i.email}</strong></Link>,
    },
  ];
  const comProblema = blocos.filter((b) => (al[b.chave] ?? []).length > 0);
  const semProblema = blocos.filter((b) => (al[b.chave] ?? []).length === 0);

  const barra = (usado: number, limite: number) => {
    const pct = Math.min(100, Math.round((usado / limite) * 100));
    return (
      <div className="h-2.5 overflow-hidden rounded-full bg-linha">
        <div className={`h-full rounded-full ${pct >= 80 ? "bg-vermelho-texto" : pct >= 60 ? "bg-amber-400" : "bg-sucesso"}`} style={{ width: `${Math.max(pct, 1)}%` }} />
      </div>
    );
  };

  return (
    <>
      <Cabecalho titulo="Dev" subtitulo={`Área técnica · atualizado em ${formatarDataHora(d.gerado_em)}`} />
      <AbasDev atual="/admin/dev" />
      <div className="flex max-w-5xl flex-col gap-6">
        {r && (
          <section className="cartao-admin flex flex-col gap-3 border-verde/60" aria-label="Resumo de hoje">
            <h2 className="titulo text-2xl text-sucesso">Resumo de hoje</h2>
            <p className="text-[15px]">
              <strong>{r.treinos.length}</strong> treino{r.treinos.length === 1 ? "" : "s"} finalizado{r.treinos.length === 1 ? "" : "s"} por{" "}
              <strong>{r.alunos_distintos}</strong> aluno{r.alunos_distintos === 1 ? "" : "s"} · <strong>{r.em_andamento}</strong> em andamento agora ·{" "}
              <Link href="/admin/dev/feedbacks" className="underline-offset-2 hover:underline"><strong>{r.feedbacks_novos}</strong> feedback{r.feedbacks_novos === 1 ? "" : "s"}</Link> ·{" "}
              <Link href="/admin/dev/erros" className="underline-offset-2 hover:underline"><strong>{r.erros}</strong> erro{r.erros === 1 ? "" : "s"}</Link> ·{" "}
              <Link href="/admin/dev/historico" className="underline-offset-2 hover:underline"><strong>{r.alteracoes}</strong> alteraç{r.alteracoes === 1 ? "ão" : "ões"}</Link> ·{" "}
              <strong>{r.acessos_painel}</strong> acesso{r.acessos_painel === 1 ? "" : "s"} ao painel
            </p>
            {r.treinos.length > 0 && (
              <ul className="flex flex-col gap-1 text-sm text-cinza">
                {r.treinos.slice(0, 15).map((t) => (
                  <li key={t.id}>
                    <Link href={`/admin/sessoes/${t.id}`} className="hover:text-white">
                      <strong className="text-white">{t.aluno}</strong> · {t.treino} · {formatarDuracao(t.minutos)} · {formatarDataHora(t.quando)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {NUMEROS.map(([k, rotulo]) => (
            <div key={k} className={`cartao-admin flex flex-col gap-1 ${k === "erros_24h" && (n[k] ?? 0) > 0 ? "border-vermelho" : ""}`}>
              <span className="titulo text-4xl leading-none">{n[k] ?? 0}</span>
              <span className="text-[13px] text-cinza">{rotulo}</span>
            </div>
          ))}
          <div className="cartao-admin flex flex-col gap-1">
            <span className="titulo text-4xl leading-none">{media !== null && media !== undefined ? formatarDuracao(media) : "—"}</span>
            <span className="text-[13px] text-cinza">Duração média (7 dias)</span>
          </div>
        </section>

        <section className="cartao-admin flex flex-col gap-4">
          <h2 className="titulo text-2xl text-vermelho-texto">Plano gratuito do Supabase</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <p className="flex justify-between text-sm"><span>Banco de dados</span><span className="text-cinza">{d.plano_gratuito.banco_mb} de {d.plano_gratuito.banco_limite_mb} MB</span></p>
              {barra(d.plano_gratuito.banco_mb, d.plano_gratuito.banco_limite_mb)}
            </div>
            <div className="flex flex-col gap-1.5">
              <p className="flex justify-between text-sm"><span>Fotos e vídeos</span><span className="text-cinza">{d.plano_gratuito.arquivos_mb} de {d.plano_gratuito.arquivos_limite_mb} MB</span></p>
              {barra(d.plano_gratuito.arquivos_mb, d.plano_gratuito.arquivos_limite_mb)}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="titulo text-3xl">Sinais de atenção</h2>
          {comProblema.length === 0 && <p className="cartao-admin text-sucesso">Nenhum problema encontrado agora.</p>}
          {comProblema.map((b) => (
            <div key={b.chave} className={`cartao-admin flex flex-col gap-2 ${b.grave ? "border-vermelho" : "border-amber-400/50"}`}>
              <h3 className="text-lg font-bold">
                {b.titulo} <span className="text-cinza">({al[b.chave].length}{al[b.chave].length >= 30 ? "+" : ""})</span>
              </h3>
              <p className="text-[13px] text-cinza">{b.explica}</p>
              <ul className="flex flex-col gap-1 text-sm text-cinza">
                {al[b.chave].map((i, k) => <li key={k}>{b.linha(i)}</li>)}
              </ul>
            </div>
          ))}
          {semProblema.length > 0 && (
            <p className="text-[13px] text-cinza">Sem ocorrências: {semProblema.map((b) => b.titulo.toLowerCase()).join(" · ")}.</p>
          )}
        </section>
      </div>
    </>
  );
}
