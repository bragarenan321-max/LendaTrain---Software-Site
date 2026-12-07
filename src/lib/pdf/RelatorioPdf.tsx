import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { duracaoMin, formatarData, formatarHora } from "@/lib/datas";
import { textoPse } from "@/lib/pse";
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
  const preenchidas = sessao.exercicios.reduce((n, e) => n + e.series.filter((x) => x.carga !== null || x.repeticoes !== null || x.pse !== null).length, 0);
  const total = sessao.exercicios.reduce((n, e) => n + e.series.length, 0);
  const infos: [string, string][] = [
    ["Aluno", sessao.aluno_nome],
    ["Treino", sessao.treino_nome],
    ["Data", formatarData(data)],
    ["Horário", `${formatarHora(sessao.iniciada_em)}${sessao.finalizada_em ? ` – ${formatarHora(sessao.finalizada_em)}` : ""}`],
    ["Duração", duracao !== null ? `${duracao} min` : "—"],
    ["Séries registradas", `${preenchidas} de ${total}`],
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

          {sessao.exercicios.map((ex, i) => (
            <View key={ex.id} style={s.exercicio} wrap={ex.series.length > 8}>
              <View style={s.exTitulo}>
                <Text style={s.exNome}>{`${i + 1}. ${ex.nome}`}</Text>
                <Text style={s.exPlano}>
                  {`${ex.series.length} série${ex.series.length === 1 ? "" : "s"}${ex.repeticoes ? ` · ${ex.repeticoes} repetições` : ""}`}
                </Text>
              </View>
              <View style={s.tabela}>
                <View style={[s.linha, s.cab]}>
                  <Text style={[s.c1, s.cabTxt]}>Nº</Text>
                  <Text style={[s.c2, s.cabTxt]}>Série</Text>
                  <Text style={[s.c3, s.cabTxt]}>Planejado</Text>
                  <Text style={[s.c4, s.cabTxt]}>Carga (kg)</Text>
                  <Text style={[s.c5, s.cabTxt]}>Reps</Text>
                  <Text style={[s.c6, s.cabTxt]}>PSE</Text>
                </View>
                {ex.series.map((se, j) => (
                  <View key={se.id} style={s.linha} wrap={false}>
                    <Text style={s.c1}>{se.identificacao || String(j + 1)}</Text>
                    <Text style={[s.c2, s.negrito]}>{se.nome || "—"}</Text>
                    <Text style={s.c3}>{se.repeticoes_planejadas || "—"}</Text>
                    <Text style={[s.c4, s.negrito]}>{num(se.carga)}</Text>
                    <Text style={[s.c5, s.negrito]}>{num(se.repeticoes)}</Text>
                    <Text style={s.c6}>{textoPse(se.pse)}</Text>
                  </View>
                ))}
              </View>
              {ex.observacoes_aluno ? (
                <Text style={s.obs}>
                  <Text style={s.obsRotulo}>Observações do exercício: </Text>
                  {ex.observacoes_aluno}
                </Text>
              ) : null}
            </View>
          ))}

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
