// Teste de ponta a ponta do pedido de 22/12 contra o Supabase local: grupos de substituição, troca
// definitiva por falta de equipamento, orientação de carga/repetições e último peso, reps e PSE.
// Uso: node testes/e2e-grupos.mjs   (com `supabase start` e `npm run build && npm start` rodando)
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const API = process.env.API_URL ?? "http://127.0.0.1:54321";
const EMAIL = process.env.ADMIN_EMAIL ?? "professor@teste.local";
const SENHA = process.env.ADMIN_SENHA ?? "senha-teste-123";
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ANON = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const FOTOS = process.env.FOTOS ?? "/tmp";

// Caminhos fixos (não dependem do PATH); ajuste por variável se estiverem em outro lugar
const PSQL = process.env.PSQL ?? "/usr/bin/psql";
const PDFTOTEXT = process.env.PDFTOTEXT ?? "/usr/bin/pdftotext";

const sql = (q) => execFileSync(PSQL, [DB, "-At", "-F", "|", "-c", q], { encoding: "utf8" }).trim();
const inserir = (q) => sql(q).split("\n")[0];
let passos = 0;
function ok(cond, msg) {
  if (!cond) throw new Error("FALHOU: " + msg);
  passos++;
  console.log("  ✓", msg);
}
const sx = Date.now().toString(36);

const lib = {};
for (const [chave, nome] of [["leg", "Leg press 45"], ["livre", "Agachamento livre"], ["hack", "Agachamento hack"], ["pendulo", "Agachamento pêndulo"], ["smith", "Agachamento Smith"], ["rosca", "Rosca direta"]])
  lib[chave] = inserir(`insert into exercicios (nome, grupo_muscular) values ('${nome} ${sx}', '${chave === "rosca" ? "Bíceps" : "Quadríceps"}') returning id`);
const nome = { leg: `Leg press 45 ${sx}`, hack: `Agachamento hack ${sx}`, smith: `Agachamento Smith ${sx}` };
const alunoId = inserir(`insert into alunos (nome, email) values ('Teste Grupos ${sx}', 'grupos.${sx}@teste.local') returning id`);
const token = sql(`select token from alunos where id='${alunoId}'`);
const fichaId = inserir(`insert into fichas (aluno_id, nome, ativa) values ('${alunoId}', 'Ficha grupos', true) returning id`);
const treinoId = inserir(`insert into treinos (ficha_id, nome) values ('${fichaId}', 'LOWER ${sx.slice(-3).toUpperCase()}') returning id`);

const browser = await chromium.launch();
try {
  console.log("\n[1] Profissional cria o grupo e a orientação");
  const admin = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await admin.newPage();
  p.on("pageerror", (e) => console.log("    [erro na página]", e.message));
  await p.goto(BASE + "/login");
  await p.getByLabel("E-mail").fill(EMAIL);
  await p.getByLabel("Senha").fill(SENHA);
  await p.getByRole("button", { name: "Entrar" }).click();
  await p.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  await p.goto(`${BASE}/admin/exercicios`);
  await p.getByRole("link", { name: "Grupos de substituição" }).click();
  await p.getByRole("button", { name: "+ Novo grupo" }).click();
  await p.getByLabel("Nome do grupo *").fill(`Padrões de agachamento ${sx}`);
  await p.getByLabel("Buscar exercício para o grupo").fill(sx);
  await p.getByLabel(nome.leg).check();
  ok(await p.getByRole("button", { name: "Salvar grupo" }).isDisabled(), "grupo com 1 exercício não pode ser salvo");
  for (const n of ["Agachamento livre", "Agachamento hack", "Agachamento pêndulo", "Agachamento Smith"]) await p.getByLabel(`${n} ${sx}`).check();
  await p.screenshot({ path: `${FOTOS}/g01-grupo-form.png` });
  await p.getByRole("button", { name: "Salvar grupo" }).click();
  const cartao = p.getByRole("listitem", { name: `Padrões de agachamento ${sx}` });
  await cartao.waitFor();
  ok((await cartao.getByRole("listitem").count()) === 5, "grupo salvo com os 5 exercícios");
  await p.screenshot({ path: `${FOTOS}/g02-grupos.png` });

  await p.goto(`${BASE}/admin/treinos/${treinoId}`);
  await p.getByRole("button", { name: "+ Adicionar exercício" }).click();
  const it = p.locator("ol > li[aria-label^='Exercício']").first();
  await it.getByLabel("Exercício (da biblioteca)").selectOption(lib.leg);
  ok(await it.getByText(/Pelo grupo Padrões de agachamento/).isVisible(), "editor mostra as opções que vêm do grupo");
  ok((await it.getByLabel("Carga orientada (kg)").count()) === 2, "orientação só nas 2 séries válidas (não na de preparo)");
  await it.getByLabel("Orientação de execução").fill("Pés na largura do ombro");
  await it.getByLabel("Carga orientada (kg)").first().pressSequentially("22,5");
  await it.getByLabel("Repetições orientadas").first().fill("10");
  await p.getByRole("button", { name: "Salvar alterações" }).click();
  await p.getByText("Treino salvo.", { exact: false }).waitFor();
  const te = sql(`select id from treino_exercicios where treino_id='${treinoId}'`);
  const planejado = () => sql(`select string_agg(coalesce(carga_orientada::text,'-') || 'x' || coalesce(reps_orientadas::text,'-'), ',' order by ordem) from series_planejadas where treino_exercicio_id='${te}'`);
  ok(planejado() === "-x-,22.50x10,-x-", "orientação gravada só na série preenchida (22,5 kg com vírgula)");
  await p.screenshot({ path: `${FOTOS}/g03-editor.png`, fullPage: true });

  console.log("\n[2] 1º treino do aluno");
  const cel = await browser.newContext({ ...devices["iPhone 13"], acceptDownloads: true });
  const a = await cel.newPage();
  a.on("pageerror", (e) => console.log("    [erro na página do aluno]", e.message));
  const f = a.locator("fieldset");
  const iniciar = async () => {
    await a.goto(`${BASE}/a/${token}/t/${treinoId}`);
    await a.getByRole("button", { name: "Iniciar treino" }).first().click();
    await a.getByRole("heading", { name: "Anotação de cargas e repetições" }).waitFor();
    return sql(`select id from sessoes where aluno_id='${alunoId}' and status='em_andamento'`);
  };
  const anotar = async (i, carga, reps, pse) => {
    await f.nth(i).getByLabel("Carga (kg)", { exact: true }).fill(carga);
    await f.nth(i).getByLabel("Repetições", { exact: true }).fill(reps);
    await f.nth(i).getByRole("button", { name: /^PSE: / }).click();
    const folha = a.getByRole("dialog", { name: "Escala de PSE" });
    if (pse === "8") await a.screenshot({ path: `${FOTOS}/g04-escala-pse.png` });
    await folha.getByRole("button", { name: new RegExp(`^${pse} `) }).click();
    await folha.waitFor({ state: "detached" });
  };
  const finalizar = async () => {
    await a.getByText("✓ Tudo salvo").waitFor();
    await a.getByRole("button", { name: "Finalizar treino" }).click();
    await a.getByRole("dialog").getByRole("button", { name: "Confirmar e gerar PDF" }).click();
    await a.waitForURL(/\/s\//, { waitUntil: "commit" });
  };
  const pdf = async (arquivo) => {
    await a.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent === "Baixar PDF" && !b.disabled), null, { timeout: 30000 });
    const [d] = await Promise.all([a.waitForEvent("download"), a.getByRole("button", { name: "Baixar PDF" }).click()]);
    await d.saveAs(`${FOTOS}/${arquivo}`);
    return execFileSync(PDFTOTEXT, ["-layout", `${FOTOS}/${arquivo}`, "-"], { encoding: "utf8" });
  };

  const s1 = await iniciar();
  ok((await a.getByText("Orientação do profissional:").count()) === 1 && (await f.nth(1).getByText("22,5 kg · 10 reps").isVisible()), "aluno vê a orientação só na série preenchida");
  ok((await a.getByText(/^Última:/).count()) === 0, "primeira vez: não há 'Última'");
  ok((await a.getByText("Observação do profissional").count()) === 0, "sem observação do profissional, o campo não aparece");
  await anotar(1, "22,5", "10", "8");
  ok((await f.nth(1).getByRole("button", { name: /^PSE: 8 — Difícil/ }).innerText()).replace(/\s*\n\s*/g, "|") === "8|Difícil|2 repetições na reserva", "PSE escolhida: nome em destaque e descrição abaixo");
  await anotar(2, "20", "8", "7");
  await finalizar();
  await a.getByText("Orientação do profissional atingida em 1 de 1 série").waitFor();
  ok(true, "conclusão mostra a orientação atingida");
  const t1 = await pdf("g-relatorio-1.pdf");
  ok(/22,5 kg · 10 reps — Atingiu/.test(t1) && t1.includes("8 — Difícil") && !t1.includes("Última vez"), "PDF 1: orientação atingida, nome da PSE e nenhuma 'Última vez'");

  console.log("\n[3] 2º treino: último registro e troca definitiva");
  const s2 = await iniciar();
  const ultimas = async (i) => (await f.nth(i).getByText(/^Última:/).allTextContents()).join(" / ");
  ok((await ultimas(1)) === "Última: 22,5 kg / Última: 10 reps / Última: 8 — Difícil", "série válida 1 mostra o último peso, reps e PSE");
  ok((await ultimas(2)) === "Última: 20 kg / Última: 8 reps / Última: 7 — 3 repetições na reserva", "série válida 2 mostra os dela");
  ok((await ultimas(0)) === "", "série de preparo não mostra (só válidas)");
  await a.locator("section").first().screenshot({ path: `${FOTOS}/g05-aluno-serie.png` });
  await a.getByRole("button", { name: /Trocar$/ }).click();
  const troca = a.getByRole("dialog", { name: "Trocar exercício" });
  await troca.getByRole("button", { name: "A academia não tem o equipamento" }).click();
  ok((await troca.getByRole("button", { name: /^Fazer / }).count()) === 4 && (await troca.getByText("Rosca direta").count()) === 0, "sugestões = os outros 4 do grupo");
  await a.screenshot({ path: `${FOTOS}/g06-trocar.png` });
  await troca.getByRole("button", { name: `Fazer ${nome.hack}` }).click();
  ok(await a.getByText(/passa a ser o exercício padrão/).isVisible(), "aluno é avisado de que a troca vira o padrão");
  ok((await ultimas(1)) === "" && (await f.nth(1).getByText("22,5 kg").count()) === 0 && (await f.nth(1).getByText("10 reps", { exact: true }).isVisible()), "no substituto: sem último registro nem carga do exercício antigo; repetições continuam");
  await a.getByText("✓ Tudo salvo").waitFor();
  ok(sql(`select exercicio_id from treino_exercicios where id='${te}'`) === lib.leg, "a ficha não muda antes de finalizar");
  await anotar(1, "60", "9", "9");
  await finalizar();
  ok(sql(`select exercicio_id || '|' || (instrucoes is null) from treino_exercicios where id='${te}'`) === `${lib.hack}|true`, "ao finalizar, o hack vira o padrão e a orientação de execução antiga sai");
  ok(planejado() === "-x-,-x10,-x-", "carga orientada do exercício antigo foi retirada, repetições ficaram");
  const t2 = await pdf("g-relatorio-2.pdf");
  ok(/10 reps — Não atingiu \(repetições abaixo\)/.test(t2) && t2.includes(`Substituiu ${nome.leg}`), "PDF 2: não atingiu e a substituição identificada");

  console.log("\n[4] Profissional é avisado");
  await p.goto(`${BASE}/admin/alunos?busca=${sx}`);
  ok(await p.getByText("Exercício trocado", { exact: true }).isVisible(), "lista de alunos sinaliza a troca");
  await p.goto(`${BASE}/admin/alunos/${alunoId}`);
  const aviso = p.getByLabel("Exercícios trocados por falta de equipamento");
  ok(await aviso.getByText(`a academia não tem ${nome.leg}. O padrão agora é ${nome.hack}`).isVisible() && await aviso.getByText(/carga orientada era do exercício antigo/).isVisible(), "página do aluno mostra o aviso");
  await p.screenshot({ path: `${FOTOS}/g07-aviso.png` });
  await aviso.getByRole("button", { name: "Ciente" }).click();
  await aviso.getByText("Trocas já vistas (1)").waitFor();
  ok(true, "'Ciente' guarda o aviso");
  await p.goto(`${BASE}/admin/sessoes/${s1}`);
  ok(await p.getByText("✓ Atingiu").isVisible() && await p.getByText("1 de 1", { exact: true }).isVisible(), "histórico do profissional mostra a orientação atingida");
  await p.screenshot({ path: `${FOTOS}/g08-historico.png`, fullPage: true });

  console.log("\n[5] 3º treino: já com o novo padrão");
  const s3 = await iniciar();
  ok((await ultimas(1)) === "Última: 60 kg / Última: 9 reps / Última: 9 — 1 repetição na reserva", "último registro do hack, feito como substituto");
  ok((await ultimas(2)) === (await ultimas(1)), "série em branco da última vez usa a válida anterior");
  await a.getByRole("button", { name: /Trocar$/ }).click();
  await troca.getByRole("button", { name: "O equipamento está ocupado" }).click();
  ok((await troca.getByRole("button", { name: /^Fazer / }).count()) === 3 && (await troca.getByText(nome.leg).count()) === 0, "o equipamento que a academia não tem não é mais sugerido");
  await troca.getByRole("button", { name: `Fazer ${nome.smith}` }).click();
  await a.getByText("✓ Tudo salvo").waitFor();
  await anotar(1, "50", "12", "6");
  await finalizar();
  ok(sql(`select exercicio_id from treino_exercicios where id='${te}'`) === lib.hack, "troca por equipamento ocupado não muda o padrão");
  ok(sql(`select count(*) from trocas_padrao where aluno_id='${alunoId}'`) === "1", "e não gera aviso");
  await iniciar();
  ok((await ultimas(1)).startsWith("Última: 60 kg"), "dia feito com o Smith não se mistura ao último registro do hack");
  await anotar(1, "62", "10", "8");
  await finalizar();
  const t4 = await pdf("g-relatorio-4.pdf");
  ok(/Última vez \(\d\d\/\d\d\/\d{4}\): 60 kg · 9 reps · PSE 9/.test(t4), "PDF mostra a última vez");
  const s2Ultimos = () => sql(`select _ultimos_json('${s2}')->'${lib.leg}'->'series'->0->>'carga'`);
  ok(s2Ultimos() === "22.50" && sql(`select _ultimos_json('${s2}') ? '${lib.hack}'`) === "f", "relatório antigo continua comparando só com o que veio antes dele");

  console.log("\n[6] Desfazer a troca");
  await p.goto(`${BASE}/admin/alunos/${alunoId}`);
  await aviso.locator("summary").click();
  p.once("dialog", (d) => d.accept());
  await aviso.getByRole("button", { name: "Voltar ao original" }).click();
  await aviso.waitFor({ state: "detached" });
  ok(sql(`select exercicio_id || '|' || instrucoes from treino_exercicios where id='${te}'`) === `${lib.leg}|Pés na largura do ombro` && planejado() === "-x-,22.50x10,-x-", "volta o exercício, a orientação e a carga originais");
  ok(sql(`select nome || '|' || (substituicao->>'nome') from sessao_exercicios where sessao_id='${s2}'`) === `${nome.leg}|${nome.hack}`, "histórico não muda");

  console.log("\n[7] Segurança e cópia de treino");
  for (const t of ["grupos_exercicios", "grupos_exercicios_itens", "trocas_padrao"]) {
    const r = await fetch(`${API}/rest/v1/${t}?select=*`, { headers: { apikey: ANON } });
    const c = await r.json();
    ok(Array.isArray(c) ? c.length === 0 : r.status >= 400, `chave pública não lê ${t}`);
  }
  for (const [fn, corpo] of [["sessao_ultimos", { p_sessao_id: s3 }], ["desfazer_troca_padrao", { p_id: s3 }], ["salvar_grupo_exercicios", { p_id: null, p_nome: "x", p_exercicios: [lib.leg, lib.hack] }], ["_ultimos_json", { p_sessao_id: s3 }]]) {
    const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    ok(r.status >= 400, `chave pública não executa ${fn} (${r.status})`);
  }
  const copia = sql(`select _copiar_treino('${treinoId}', '${fichaId}', 'COPIA', 9)`);
  ok(sql(`select string_agg(coalesce(sp.carga_orientada::text,'-'), ',' order by sp.ordem) from series_planejadas sp join treino_exercicios x on x.id=sp.treino_exercicio_id where x.treino_id='${copia}'`) === "-,22.50,-", "duplicar treino leva a orientação");

  console.log(`\nTODOS OS ${passos} TESTES DE GRUPOS PASSARAM`);
} finally {
  await browser.close();
}
