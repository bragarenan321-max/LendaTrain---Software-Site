import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { duracaoMin, formatarData, formatarDuracao, formatarHora } from "@/lib/datas";
import { resumoTecnica, rotuloTipoSerie } from "@/lib/prescricao";
import { nivelPse } from "@/lib/pse";
import { nomeRealizado, planejadoSerie, resultadoOrientacao, resumoOrientacao, textoCardio, textoEtapas, textoUltimaVez } from "@/lib/relatorio";
import { ehValida, volumeExercicio, volumeSessao } from "@/lib/volume";
import type { Sessao } from "@/lib/tipos";

let fontesRegistradas = false;
function registrarFontes(origem: string) {
  if (fontesRegistradas) return;
  Font.register({
    family: "Anton",
    fonts: [
      { src: `${origem}/fonts/anton.woff`, fontWeight: 400 },
      { src: `${origem}/fonts/anton.woff`, fontWeight: 400, fontStyle: "italic" },
    ],
  });
  Font.register({
    family: "Inter",
    fonts: [
      { src: `${origem}/fonts/inter-400.woff`, fontWeight: 400 },
      { src: `${origem}/fonts/inter-700.woff`, fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback((p) => [p]);
  fontesRegistradas = true;
}

const VERMELHO = "#B4020E";
const CINZA = "#6b6b6b";

const s = StyleSheet.create({
  pagina: { fontFamily: "Inter", fontSize: 9.5, color: "#111", paddingBottom: 46, backgroundColor: "#fff" },
  topo: { backgroundColor: "#000", paddingHorizontal: 32, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 118, height: 76 },
  topoTitulo: { fontFamily: "Anton", fontSize: 22, color: "#fff", textTransform: "uppercase", textAlign: "right" },
  topoSub: { color: "#A6A6A6", fontSize: 9, textAlign: "right", marginTop: 2 },
  faixa: { height: 5, backgroundColor: VERMELHO },
  corpo: { paddingHorizontal: 32, paddingTop: 18 },
  infos: { flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderColor: "#e2e2e2", borderRadius: 6, marginBottom: 16 },
  info: { width: "33.33%", padding: 9, borderColor: "#e2e2e2" },
  infoRotulo: { fontSize: 7.5, color: CINZA, textTransform: "uppercase", letterSpacing: 0.6 },
  infoValor: { fontSize: 11, fontWeight: 700, marginTop: 2 },
  exercicio: { marginBottom: 14 },
  exTitulo: { backgroundColor: VERMELHO, color: "#fff", paddingHorizontal: 10, paddingVertical: 6, borderTopLeftRadius: 5, borderTopRightRadius: 5, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  exNome: { fontFamily: "Anton", fontSize: 13, textTransform: "uppercase" },
  exPlano: { fontSize: 8.5 },
  tabela: { borderWidth: 1, borderTopWidth: 0, borderColor: "#e2e2e2" },
  linha: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#eeeeee", minHeight: 20, alignItems: "center" },
  cab: { backgroundColor: "#f4f4f4" },
  cabTxt: { fontSize: 7.5, fontWeight: 700, color: "#444", textTransform: "uppercase" },
  c1: { width: "9%", paddingHorizontal: 6 },
  c2: { width: "33%", paddingHorizontal: 6 },
  c3: { width: "14%", paddingHorizontal: 6 },
  c4: { width: "13%", paddingHorizontal: 6, textAlign: "right" },
  c5: { width: "10%", paddingHorizontal: 6, textAlign: "right" },
  c6: { width: "21%", paddingHorizontal: 6 },
  negrito: { fontWeight: 700 },
  serie: { borderBottomWidth: 1, borderColor: "#eeeeee" },
  extras: { paddingHorizontal: 6, paddingBottom: 4, gap: 1.5, fontSize: 8 },
  ultima: { color: CINZA, fontSize: 7.5 },
  pseDescricao: { fontSize: 7, color: CINZA },
  obs: { borderWidth: 1, borderTopWidth: 0, borderColor: "#e2e2e2", padding: 7, fontSize: 8.5, color: "#333" },
  obsRotulo: { fontWeight: 700, color: "#111" },
  geral: { marginTop: 4, borderLeftWidth: 3, borderColor: VERMELHO, backgroundColor: "#f6f6f6", padding: 10 },
  geralTitulo: { fontFamily: "Anton", fontSize: 12, textTransform: "uppercase", color: VERMELHO, marginBottom: 4 },
  rodape: { position: "absolute", bottom: 18, left: 32, right: 32, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: CINZA, borderTopWidth: 1, borderColor: "#e2e2e2", paddingTop: 6 },
});

function num(v: number | null) {
  if (v === null || v === undefined) return "—";
  return String(v).replace(".", ",");
}

export function RelatorioPdf({ sessao, logo }: { sessao: Sessao; logo: string }) {
  const data = sessao.finalizada_em ?? sessao.iniciada_em;
  const duracao = duracaoMin(sessao.iniciada_em, sessao.finalizada_em);
  const vol = volumeSessao(sessao);
  const orient = resumoOrientacao(sessao);
  const infos: [string, string][] = [
    ["Aluno", sessao.aluno_nome],
    ["Treino", sessao.treino_nome],
    ["Data", formatarData(data)],
    ["Horário", `${formatarHora(sessao.iniciada_em)}${sessao.finalizada_em ? ` – ${formatarHora(sessao.finalizada_em)}` : ""}`],
    ["Duração", formatarDuracao(duracao)],
    ["Séries válidas", `${vol.validasFeitas} de ${vol.validasPrescritas}${vol.outrasFeitas ? ` (+${vol.outrasFeitas} preparo)` : ""}`],
  ];

  return (
    <Document title={`LENDATRAIN - ${sessao.treino_nome} - ${formatarData(data)}`} author="LENDATRAIN" creator="LENDATRAIN" language="pt-BR">
      <Page size="A4" style={s.pagina}>
        <View style={s.topo} fixed>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={logo} style={s.logo} />
          <View>
            <Text style={s.topoTitulo}>Relatório de treino</Text>
            <Text style={s.topoSub}>{sessao.profissional ? `Profissional: ${sessao.profissional}` : "Prescrição e acompanhamento"}</Text>
          </View>
        </View>
        <View style={s.faixa} fixed />
        <View style={s.corpo}>
          <View style={s.infos}>
            {infos.map(([r, v], i) => (
              <View key={r} style={[s.info, { borderRightWidth: i % 3 === 2 ? 0 : 1, borderBottomWidth: i < 3 ? 1 : 0 }]}>
                <Text style={s.infoRotulo}>{r}</Text>
                <Text style={s.infoValor}>{v}</Text>
              </View>
            ))}
          </View>

          {orient ? (
            <View style={[s.geral, { marginTop: 0, marginBottom: 14 }]} wrap={false}>
              <Text>
                <Text style={s.negrito}>Orientação do profissional: </Text>
                {`atingida em ${orient.atingidas} de ${orient.total} ${orient.total === 1 ? "série orientada" : "séries orientadas"}.`}
              </Text>
            </View>
          ) : null}

          {sessao.exercicios.map((ex, i) => {
            const real = nomeRealizado(ex);
            const v = volumeExercicio(ex);
            const iso = ex.tipo === "isometrico";
            return (
            <View key={ex.id} style={s.exercicio} wrap={ex.series.length > 8}>
              <View style={s.exTitulo}>
                <Text style={s.exNome}>{`${i + 1}. ${real.nome}${ex.grupo_id ? " (bi-set)" : ""}`}</Text>
                <Text style={s.exPlano}>
                  {ex.tipo === "cardio" ? "Cardio" : `${v.validasFeitas} de ${v.validasPrescritas} séries válidas${ex.repeticoes ? ` · ${ex.repeticoes} repetições` : ""}`}
                </Text>
              </View>
              {real.nota ? <Text style={s.obs}>{`${real.nota}. Prescrição original preservada.`}</Text> : null}
              {ex.tipo === "cardio" ? (
                <View style={s.tabela}>
                  <Text style={s.obs}><Text style={s.obsRotulo}>Prescrito: </Text>{textoCardio(ex).prescrito}</Text>
                  <Text style={s.obs}><Text style={s.obsRotulo}>Realizado: </Text>{textoCardio(ex).realizado}</Text>
                </View>
              ) : (
              <View style={s.tabela}>
                <View style={[s.linha, s.cab]}>
                  <Text style={[s.c1, s.cabTxt]}>Nº</Text>
                  <Text style={[s.c2, s.cabTxt]}>Série</Text>
                  <Text style={[s.c3, s.cabTxt]}>Planejado</Text>
                  <Text style={[s.c4, s.cabTxt]}>Carga (kg)</Text>
                  <Text style={[s.c5, s.cabTxt]}>{iso ? "Tempo" : "Reps"}</Text>
                  <Text style={[s.c6, s.cabTxt]}>PSE</Text>
                </View>
                {ex.series.map((se, j) => {
                  const etapas = textoEtapas(se);
                  const valida = ehValida(se);
                  const orientacao = resultadoOrientacao(se, ex);
                  const ultima = textoUltimaVez(sessao, ex, se);
                  const pse = nivelPse(se.pse);
                  return (
                  <View key={se.id} style={s.serie} wrap={false}>
                  <View style={[s.linha, { borderBottomWidth: 0 }, valida ? {} : { color: CINZA }]}>
                    <Text style={s.c1}>{se.identificacao || String(j + 1)}</Text>
                    <View style={s.c2}>
                      <Text style={s.negrito}>{`${se.nome || "—"}${valida ? "" : ` (${rotuloTipoSerie(se.tipo).toLowerCase()})`}`}</Text>
                      {se.tecnica ? <Text style={{ fontSize: 7.5 }}>{resumoTecnica(se.tecnica, se.tecnica_config)}</Text> : null}
                      {etapas ? <Text style={{ fontSize: 7.5, fontWeight: 700 }}>{etapas}</Text> : null}
                    </View>
                    <Text style={s.c3}>{planejadoSerie(se, ex)}</Text>
                    <Text style={[s.c4, s.negrito]}>{num(se.carga)}</Text>
                    <Text style={[s.c5, s.negrito]}>{iso ? (se.duracao_seg !== null ? `${se.duracao_seg} s` : "—") : num(se.repeticoes)}</Text>
                    <View style={s.c6}>
                      <Text style={s.negrito}>{pse ? `${pse.valor}${pse.nome ? ` — ${pse.nome}` : ""}` : "—"}</Text>
                      {pse?.descricao ? <Text style={s.pseDescricao}>{pse.descricao}</Text> : null}
                    </View>
                  </View>
                  {orientacao || ultima || se.observacoes_planejadas ? (
                    <View style={s.extras}>
                      {orientacao ? (
                        <Text>
                          <Text style={s.negrito}>Orientação do profissional: </Text>
                          {`${orientacao.orientacao} — `}
                          <Text style={{ fontWeight: 700, color: orientacao.situacao === "atingiu" ? "#11803b" : orientacao.situacao === "nao" ? VERMELHO : CINZA }}>{orientacao.texto}</Text>
                        </Text>
                      ) : null}
                      {se.observacoes_planejadas ? <Text><Text style={s.negrito}>Observação do profissional: </Text>{se.observacoes_planejadas}</Text> : null}
                      {ultima ? <Text style={s.ultima}>{ultima}</Text> : null}
                    </View>
                  ) : null}
                  </View>
                  );
                })}
              </View>
              )}
              {ex.observacoes_profissional ? (
                <Text style={s.obs}>
                  <Text style={s.obsRotulo}>Observação do profissional: </Text>
                  {ex.observacoes_profissional}
                </Text>
              ) : null}
              {ex.observacoes_aluno ? (
                <Text style={s.obs}>
                  <Text style={s.obsRotulo}>Observações do exercício: </Text>
                  {ex.observacoes_aluno}
                </Text>
              ) : null}
            </View>
            );
          })}

          <View style={s.geral} wrap={false}>
            <Text style={s.geralTitulo}>Observações gerais do treinamento</Text>
            <Text>{sessao.observacoes_gerais || "Nenhuma observação registrada."}</Text>
          </View>
        </View>
        <View style={s.rodape} fixed>
          <Text>{`LENDATRAIN · ${sessao.aluno_nome} · ${sessao.treino_nome} · ${formatarData(data)}`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function gerarPdf(sessao: Sessao): Promise<Blob> {
  const origem = window.location.origin;
  registrarFontes(origem);
  const { pdf } = await import("@react-pdf/renderer");
  return pdf(<RelatorioPdf sessao={sessao} logo={`${origem}/marca/logo-pdf.png`} />).toBlob();
}

export function nomeArquivoPdf(sessao: Sessao): string {
  const data = formatarData(sessao.finalizada_em ?? sessao.iniciada_em).replace(/\//g, "-");
  const base = `LENDATRAIN-${sessao.treino_nome}-${sessao.aluno_nome.split(" ")[0]}-${data}`;
  return base.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9-]+/g, "-").replace(/-+/g, "-") + ".pdf";
}
