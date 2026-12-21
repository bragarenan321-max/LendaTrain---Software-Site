// Teste de ponta a ponta da PRESCRIÇÃO AVANÇADA (feedback de 21/12) contra o Supabase local.
// Cobre os 15 cenários pedidos: descanso por série, bi-set, HIIT, isométrico, séries válidas,
// dropset, myo-reps, mídia na ficha, alerta e explicação de PSE, orientações, substituições,
// histórico preservado, campo de observações sem alça e relatórios.
// Uso: node testes/e2e-prescricao.mjs   (com `supabase start` e `npm run build && npm start` rodando)
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const EMAIL = process.env.ADMIN_EMAIL ?? "professor@teste.local";
const SENHA = process.env.ADMIN_SENHA ?? "senha-teste-123";
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ARQ = process.env.ARQUIVOS ?? new URL("./arquivos", import.meta.url).pathname;
const FOTOS = process.env.FOTOS ?? "/tmp";

const sql = (q) => execFileSync("psql", [DB, "-At", "-F", "|", "-c", q], { encoding: "utf8" }).trim();
let passos = 0;
function ok(cond, msg) {
  if (!cond) throw new Error("FALHOU: " + msg);
  passos++;
  console.log("  ✓", msg);
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const sx = Date.now().toString(36);

// ---------- Dados de base (direto no banco: o foco aqui é a prescrição) ----------
const lib = {};
for (const [chave, nome, grupo, padrao] of [
  ["supino", "Supino reto", "Peitoral", "Empurrar horizontal"],
  ["halteres", "Supino com halteres", "Peitoral", "Empurrar horizontal"],
  ["crucifixo", "Crucifixo máquina", "Peitoral", "Isolado"],
  ["remada", "Remada baixa", "Costas", "Puxar horizontal"],
  ["extensora", "Cadeira extensora", "Quadríceps", "Extensão de joelho"],
  ["legpress", "Leg press", "Quadríceps", "Agachar"],
  ["prancha", "Prancha abdominal", "Abdômen", "Estabilização (core)"],
  ["esteira", "Esteira", "Cardiorrespiratório", "Locomoção"],
])
  lib[chave] = sql(`insert into exercicios (nome, grupo_muscular, padrao_movimento) values ('${nome} ${sx}', '${grupo}', '${padrao}') returning id`).split("\n")[0];
const alunoId = sql(`insert into alunos (nome, email) values ('Teste Prescrição ${sx}', 'prescricao.${sx}@teste.local') returning id`).split("\n")[0];
const token = sql(`select token from alunos where id='${alunoId}'`);
const fichaId = sql(`insert into fichas (aluno_id, nome, ativa) values ('${alunoId}', 'Ficha avançada', true) returning id`).split("\n")[0];
const treinoId = sql(`insert into treinos (ficha_id, nome) values ('${fichaId}', 'AVANCADO ${sx.slice(-3).toUpperCase()}') returning id`).split("\n")[0];

const browser = await chromium.launch();
try {
  // ======================= PROFISSIONAL MONTA O TREINO =======================
  console.log("\n[1] Profissional monta o treino com todos os recursos novos");
  const admin = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const p = await admin.newPage();
  p.on("pageerror", (e) => console.log("    [erro na página]", e.message));
  await p.goto(BASE + "/login");
  await p.getByLabel("E-mail").fill(EMAIL);
  await p.getByLabel("Senha").fill(SENHA);
  await p.getByRole("button", { name: "Entrar" }).click();
  await p.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  await p.goto(`${BASE}/admin/treinos/${treinoId}`);
  const itens = p.locator("ol > li[aria-label^='Exercício']");
  const novo = async (chave) => {
    const n = await itens.count();
    await p.getByRole("button", { name: "+ Adicionar exercício" }).click();
    const it = itens.nth(n);
    await it.getByLabel("Exercício (da biblioteca)").selectOption(lib[chave]);
    return it;
  };

  // 1) Supino: aquecimentos, descanso padrão + descanso próprio, metas, PSE, dropset, destaque, mídia, substituições
  const sup = await novo("supino");
  await sup.getByLabel("Faixa de repetições").fill("10 a 12");
  await sup.getByLabel("Meta de carga", { exact: true }).fill("30 kg");
  await sup.getByLabel("Descanso padrão (s)").fill("90");
  await sup.getByLabel("PSE prescrita", { exact: true }).selectOption("7");
  await sup.getByLabel("Orientação de execução").fill("Controlar a descida e não tirar os ombros do apoio");
  await sup.getByLabel("Recomendação de progressão").fill("Fez 12 em todas? Suba 2 kg");
  await sup.getByRole("button", { name: "+ Série de aquecimento no início" }).click();
  await sup.getByLabel("Tipo da série").nth(1).selectOption("aquecimento");
  await sup.getByRole("button", { name: "+ Adicionar série" }).click();
  await sup.getByLabel("Descanso após a série em segundos").nth(3).fill("120");
  await sup.getByRole("button", { name: "Mais opções da série" }).nth(4).click();
  await sup.getByLabel("Orientação da série").fill("Pegada fechada na última");
  await sup.getByLabel(/Destacar esta orientação/).check();
  await sup.getByLabel("Meta de carga da série").fill("32 kg");
  await sup.getByRole("group", { name: "Técnica especial" }).getByRole("button", { name: "Dropset" }).click();
  await sup.getByLabel("Descanso entre as etapas do dropset").fill("0");
  ok((await sup.getByLabel("Tipo da série").evaluateAll((e) => e.map((x) => x.value))).join(",") === "aquecimento,aquecimento,valida,valida,valida", "supino com 2 aquecimentos + 3 válidas");
  await sup.locator("summary", { hasText: "Imagem e vídeo nesta ficha" }).click();
  await sup.getByLabel("Exercício 1: Arquivo de imagem").setInputFiles(`${ARQ}/agachamento.jpg`);
  await p.getByText("Enviando imagem…").waitFor({ state: "detached" });
  await sup.getByText("Mídia própria desta ficha").waitFor();
  ok(true, "imagem enviada dentro da ficha, com prévia antes de salvar (cenário 8)");
  await sup.locator("summary", { hasText: "Substituições" }).click();
  await sup.getByRole("button", { name: "+ Adicionar alternativa" }).click();
  await sup.getByLabel("Exercício substituto 1").selectOption(lib.halteres);
  await sup.getByLabel("Substituição 1").getByLabel("Indisponível").uncheck();
  await sup.getByLabel("Orientação da substituição 1").fill("Use 2 halteres de 12 kg");
  await sup.getByRole("button", { name: "+ Adicionar alternativa" }).click();
  await sup.getByLabel("Exercício substituto 2").selectOption(lib.crucifixo);
  await sup.getByLabel("Substituição 2").getByLabel("Ocupado").uncheck();
  await sup.getByLabel("Substituição 2").getByLabel("Quebrado").uncheck();
  const grupoSugerido = await sup.getByLabel("Exercício substituto 1").locator("optgroup").first().getAttribute("label");
  ok(grupoSugerido === "Mesmo grupo / movimento", "sugestões de substituto do mesmo grupo muscular aparecem primeiro");

  // 2) e 3) Bi-set: remada + cadeira extensora
  await novo("remada");
  await novo("extensora");
  await p.getByRole("button", { name: "⇅ Agrupar 2 e 3 em bi-set" }).click();
  await p.getByLabel("Intervalo entre os 2 exercícios (s)").fill("15");
  await p.getByLabel("Descanso após a dupla (s)").fill("60");
  ok(await itens.nth(1).getByText("Bi-set A1").isVisible() && await itens.nth(2).getByText("Bi-set A2").isVisible(), "bi-set identificado visualmente (A1 / A2)");

  // 4) Leg press com myo-reps na 2ª série
  const leg = await novo("legpress");
  await leg.getByRole("button", { name: "Mais opções da série" }).nth(1).click();
  await leg.getByRole("group", { name: "Técnica especial" }).getByRole("button", { name: "Myo-reps" }).click();
  await leg.getByLabel("Quantidade de blocos").fill("4");

  // 5) Prancha isométrica com tempos diferentes
  const pr = await novo("prancha");
  await pr.getByRole("group", { name: "Tipo de exercício" }).getByRole("button", { name: "Isométrico" }).click();
  await pr.getByLabel("Tempo da série em segundos").nth(2).fill("45");
  await pr.getByLabel("Descanso padrão (s)").fill("30");

  // 6) Esteira HIIT
  const est = await novo("esteira");
  p.once("dialog", (d) => d.accept());
  await est.getByRole("group", { name: "Tipo de exercício" }).getByRole("button", { name: "Cardio" }).click();
  await est.getByRole("button", { name: "Intervalado / HIIT" }).click();
  await est.getByLabel("Duração da etapa 1 em segundos").fill("5");
  await est.getByLabel("Duração da etapa 2 em segundos").fill("5");
  await est.getByLabel("Quantidade de rodadas").fill("2");
  await est.getByLabel("Intensidade da etapa 2").fill("Forte");
  await est.getByLabel("Velocidade da etapa 2").fill("10 km/h");
  ok((await est.getByText("00:20").count()) === 1, "duração total do protocolo calculada (2 × 10 s = 00:20)");

  // Validação: isométrico sem tempo é recusado antes de salvar
  await pr.getByLabel("Tempo da série em segundos").nth(1).fill("");
  await p.getByRole("button", { name: "Salvar alterações" }).click();
  await p.getByText(/informe o tempo \(segundos\) de todas as séries isométricas/).waitFor();
  ok(true, "validação: isométrico sem tempo não salva");
  await pr.getByLabel("Tempo da série em segundos").nth(1).fill("30");
  await p.getByRole("button", { name: "Salvar alterações" }).click();
  await p.getByText("Treino salvo.", { exact: false }).waitFor();
  await p.screenshot({ path: `${FOTOS}/p01-editor.png`, fullPage: true });

  const te = (chave) => `(select id from treino_exercicios where treino_id='${treinoId}' and exercicio_id='${lib[chave]}')`;
  ok(sql(`select string_agg(tipo || ':' || coalesce(descanso_seg::text,'-'), ',' order by ordem) from series_planejadas where treino_exercicio_id=${te("supino")}`) === "aquecimento:-,aquecimento:-,valida:-,valida:120,valida:-", "descanso próprio da série 4 + padrão do exercício gravados (cenário 1)");
  ok(sql(`select descanso_seg || '|' || carga_meta || '|' || pse_alvo || '|' || (imagem_path like 'exercicios/%') from treino_exercicios where id=${te("supino")}`) === "90|30 kg|7|true", "descanso padrão, meta de carga, PSE e mídia da ficha gravados");
  ok(sql(`select tecnica || '|' || jsonb_array_length(tecnica_config->'etapas') || '|' || destaque from series_planejadas where treino_exercicio_id=${te("supino")} and ordem=5`) === "dropset|2|true", "dropset com 2 reduções e orientação em destaque gravados");
  ok(sql(`select string_agg(array_to_string(motivos, '+'), ' / ' order by prioridade) from treino_substitutos where treino_exercicio_id=${te("supino")}`) === "ocupado+quebrado / indisponivel", "substituições com prioridade e motivos gravadas");
  ok(sql(`select count(distinct grupo_id) || '|' || count(*) from treino_exercicios where treino_id='${treinoId}' and grupo_id is not null`) === "1|2", "bi-set gravado como 1 grupo com 2 exercícios");
  ok(sql(`select intervalo_seg || '|' || descanso_seg from treino_grupos where treino_id='${treinoId}'`) === "15|60", "intervalo e descanso do bi-set gravados");
  ok(sql(`select string_agg(tempo_seg::text, ',' order by ordem) from series_planejadas where treino_exercicio_id=${te("prancha")}`) === "30,30,45", "isométrico com tempos diferentes por série");
  ok(sql(`select tipo || '|' || (cardio->>'modo') || '|' || (cardio->>'rodadas') || '|' || (select count(*) from series_planejadas where treino_exercicio_id=${te("esteira")}) from treino_exercicios where id=${te("esteira")}`) === "cardio|intervalado|2|0", "cardio intervalado gravado (sem séries)");
  ok(sql(`select tecnica || '|' || (tecnica_config->>'blocos') from series_planejadas where treino_exercicio_id=${te("legpress")} and ordem=2`) === "myoreps|4", "myo-reps gravado");

  // Banco recusa configurações inconsistentes mesmo fora da tela
  const recusa = (q) => {
    try {
      execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-c", q], { stdio: "pipe" });
      return false;
    } catch {
      return true;
    }
  };
  ok(recusa(`update series_planejadas set tecnica='dropset', tecnica_config='{"etapas":[]}' where treino_exercicio_id=${te("legpress")} and ordem=3`), "banco recusa dropset sem reduções");
  ok(recusa(`update treino_exercicios set cardio='{"modalidade":"esteira","modo":"intervalado","rodadas":0,"intervalos":[]}' where id=${te("esteira")}`), "banco recusa HIIT sem etapas");

  // ======================= ALUNO EXECUTA =======================
  console.log("\n[2] Aluno: prévia e início");
  const cel = await browser.newContext({ ...devices["iPhone 13"], acceptDownloads: true });
  const a = await cel.newPage();
  a.on("pageerror", (e) => console.log("    [erro na página do aluno]", e.message));
  await a.goto(`${BASE}/a/${token}/t/${treinoId}`);
  await a.getByRole("button", { name: "Iniciar treino" }).first().waitFor();
  ok(await a.getByText("Bi-set A", { exact: true }).isVisible(), "prévia mostra o bi-set agrupado");
  ok(await a.getByText("Repetir 2 vezes").isVisible(), "prévia mostra o protocolo HIIT");
  ok((await a.getByText("Dropset", { exact: true }).count()) >= 1, "prévia mostra o dropset");
  await a.screenshot({ path: `${FOTOS}/p02-previa.png`, fullPage: true });
  await a.getByRole("button", { name: "Iniciar treino" }).first().click();
  await a.getByRole("heading", { name: "Sequência do bi-set" }).waitFor();
  const sessaoId = sql(`select id from sessoes where aluno_id='${alunoId}' and status='em_andamento'`);
  const f = a.locator("fieldset");

  console.log("\n[3] Cenário 8 e 10: mídia da ficha e orientações");
  const img = await a.locator("article").first().locator("img").first().getAttribute("src");
  ok(img.includes(sql(`select imagem_path from treino_exercicios where id=${te("supino")}`)), "imagem adicionada na ficha aparece para o aluno");
  ok(await a.getByText("Meta de carga: 30 kg").first().isVisible() && await a.getByText("PSE prescrita: 7").first().isVisible(), "metas do exercício aparecem");
  ok(await a.getByText("Controlar a descida e não tirar os ombros do apoio").isVisible(), "orientação de execução aparece");
  ok(await f.nth(4).getByText("Pegada fechada na última").isVisible() && (await f.nth(4).getByText("Importante:").count()) === 1, "orientação da série 5 em destaque, só nela");
  ok(await f.nth(4).getByText("Carga 32 kg · PSE 7").isVisible(), "meta de carga da série sobrepõe a do exercício");

  console.log("\n[4] Cenário 1: descanso por série e cronômetro");
  ok(await f.nth(2).getByRole("button", { name: /Descanso 1:30/ }).isVisible(), "série 3 usa o descanso padrão (1:30)");
  ok(await f.nth(3).getByRole("button", { name: /Descanso 2 min/ }).isVisible(), "série 4 usa o descanso próprio (2 min)");
  await f.nth(3).getByRole("button", { name: /Descanso 2 min/ }).click();
  const timer = a.getByRole("timer");
  await timer.waitFor();
  ok(/0[12]:\d\d/.test(await timer.textContent()), "cronômetro regressivo do descanso começa em 2:00");
  await a.getByRole("button", { name: "Pausar" }).click();
  const pausado = await timer.locator("p.font-mono").textContent();
  await esperar(1500);
  ok((await timer.locator("p.font-mono").textContent()) === pausado, "pausar congela o tempo");
  await a.getByRole("button", { name: "Continuar" }).click();
  await a.getByRole("button", { name: "Reiniciar" }).click();
  ok((await timer.locator("p.font-mono").textContent()) === "02:00", "reiniciar volta ao tempo prescrito");
  await a.getByRole("button", { name: "Encerrar" }).click();
  await timer.waitFor({ state: "detached" });
  ok(true, "encerrar fecha o cronômetro");

  console.log("\n[5] Cenários 9 e 11: PSE acima do prescrito e explicação");
  const pse = async (fs, v) => {
    await fs.getByRole("button", { name: /^PSE: / }).click();
    const folha = a.getByRole("dialog", { name: "Escala de PSE" });
    await folha.getByRole("button", { name: new RegExp(`^${v} `) }).click();
    await folha.waitFor({ state: "detached" });
  };
  const preencher = async (fs, carga, reps) => {
    await fs.getByLabel("Carga (kg)", { exact: true }).fill(carga);
    await fs.getByLabel("Repetições", { exact: true }).fill(reps);
  };
  await preencher(f.nth(0), "20", "12");
  await preencher(f.nth(1), "25", "10");
  await preencher(f.nth(2), "30", "10");
  await pse(f.nth(2), 9);
  ok(await f.nth(2).getByText(/Seu esforço percebido está acima do planejado pelo profissional/).isVisible(), "PSE 9 com prescrita 7 mostra o aviso na hora");
  ok(await f.nth(2).getByText("(prescrita 7, registrada 9)").isVisible(), "aviso informa prescrita e registrada");
  await preencher(f.nth(3), "30", "10");
  await pse(f.nth(3), 7);
  ok((await f.nth(3).getByRole("alert").count()) === 0, "PSE igual à prescrita não mostra aviso");
  ok((await f.nth(2).getByLabel("Carga (kg)", { exact: true }).inputValue()) === "30", "carga não é alterada pelo aviso");
  await f.nth(2).getByRole("button", { name: "O que significa PSE 9" }).click();
  const exp = a.getByRole("dialog", { name: "PSE 9" });
  ok(await exp.getByText("1 repetição na reserva").isVisible() && await exp.getByText("Entre difícil e extremamente difícil").isVisible(), "pop-up explica a PSE 9 (descrição da tabela e intensidade)");
  await exp.getByRole("button", { name: "Fechar" }).click();
  await f.nth(4).getByRole("button", { name: /^PSE: / }).click();
  const escala = a.getByRole("dialog", { name: "Escala de PSE" });
  ok(await escala.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top === 0 && Math.abs(r.height - innerHeight) < 2; }), "a escala de PSE abre cobrindo a tela do celular (não fica presa dentro do cartão)");
  const rotulos = { 0: "Extremamente fácil", 2: "Fácil", 4: "Relativamente fácil", 6: "Relativamente difícil", 8: "Difícil", 10: "Extremamente difícil" };
  for (const [v, r] of Object.entries(rotulos)) ok((await escala.getByRole("button", { name: new RegExp(`^${v} .*${r}$`) }).count()) === 1, `escala mostra ${v} = ${r} (mesma escala LENDATRAIN)`);
  const tabela = { 10: "Esforço máximo", 9: "1 repetição na reserva", 8: "2 repetições na reserva", 7: "3 repetições na reserva", 6: "4 a 6 repetições na reserva", 4: "Esforço leve", 1: "Pouco ou nenhum esforço" };
  for (const [v, d] of Object.entries(tabela)) ok((await escala.getByRole("button", { name: new RegExp(`^${v} ${d}`) }).count()) === 1, `escala descreve ${v} como "${d}" (tabela do profissional)`);
  await escala.getByRole("button", { name: "Fechar" }).click();
  await a.screenshot({ path: `${FOTOS}/p03-aluno-pse.png` });

  console.log("\n[6] Cenário 6: dropset");
  await f.nth(4).getByLabel("Carga (kg)", { exact: true }).fill("40");
  await f.nth(4).getByLabel("Reps · série principal").fill("8");
  ok(await f.nth(4).getByText("≈ 32 kg").isVisible() && await f.nth(4).getByText("≈ 25,5 kg").isVisible(), "dropset sugere a carga de cada redução (40 → 32 → 25,5 kg)");
  await f.nth(4).getByLabel("Redução 1 (-20%): carga (kg)").fill("32");
  await f.nth(4).getByLabel("Redução 1 (-20%): repetições").fill("6");
  await f.nth(4).getByLabel("Redução 2 (-20%): carga (kg)").fill("26");
  await f.nth(4).getByLabel("Redução 2 (-20%): repetições").fill("5");
  await a.getByText("✓ Tudo salvo").waitFor();
  const ssId = (chave, ordem) => `(select ss.id from sessao_series ss join sessao_exercicios e on e.id=ss.sessao_exercicio_id where e.sessao_id='${sessaoId}' and e.origem_id=${te(chave)} and ss.ordem=${ordem})`;
  ok(sql(`select carga || 'x' || repeticoes || '|' || etapas::text from sessao_series where id=${ssId("supino", 5)}`) === `40.00x8|[{"carga": 32, "repeticoes": 6}, {"carga": 26, "repeticoes": 5}]`, "dropset: série principal e cada redução registradas separadamente");

  console.log("\n[7] Cenários 12 e 13: substituição");
  await a.getByRole("button", { name: "Máquina ocupada ou indisponível? Trocar" }).first().click();
  const troca = a.getByRole("dialog", { name: "Trocar exercício" });
  await troca.getByRole("button", { name: "Não tenho acesso ao equipamento" }).click();
  ok((await troca.getByText(`Crucifixo máquina ${sx}`).count()) >= 1 && (await troca.getByText(`Supino com halteres ${sx}`).count()) === 0, "sem acesso: aparece só o crucifixo");
  await troca.getByRole("button", { name: "O equipamento está ocupado" }).click();
  ok((await troca.getByText(`Supino com halteres ${sx}`).count()) >= 1 && (await troca.getByText(`Crucifixo máquina ${sx}`).count()) === 0, "ocupado: aparece só o supino com halteres");
  ok(await troca.getByText("Use 2 halteres de 12 kg").isVisible() && await troca.getByText("Grupo muscular: Peitoral").isVisible(), "alternativa mostra orientação e grupo muscular");
  await troca.getByRole("button", { name: `Fazer Supino com halteres ${sx}` }).click();
  await a.getByText(/Substituição:/).waitFor();
  await a.getByText("✓ Tudo salvo").waitFor();
  ok(sql(`select nome || '|' || (substituicao->>'nome') || '|' || (substituicao->>'motivo') from sessao_exercicios where sessao_id='${sessaoId}' and origem_id=${te("supino")}`) === `Supino reto ${sx}|Supino com halteres ${sx}|ocupado`, "registro guarda o original e o exercício feito (com motivo)");
  ok(sql(`select exercicio_id from treino_exercicios where id=${te("supino")}`) === lib.supino, "prescrição original não muda");

  console.log("\n[8] Cenário 2: bi-set na sequência");
  ok(await a.getByRole("group", { name: "Rodada 1" }).first().isVisible() || (await a.getByLabel("Rodada 1").count()) === 1, "bi-set dividido em rodadas");
  const r2 = a.getByLabel("Rodada 2");
  const nomesR2 = await r2.locator("fieldset legend").allTextContents();
  ok(nomesR2.length === 2 && nomesR2[0].startsWith("A1") && nomesR2[1].startsWith("A2"), "na rodada, A1 vem antes de A2: " + nomesR2.join(" | "));
  ok(await r2.locator("fieldset").nth(0).getByRole("button", { name: /Intervalo 15 s/ }).isVisible(), "depois do A1: intervalo de 15 s");
  ok(await r2.locator("fieldset").nth(1).getByRole("button", { name: /Descanso 1 min/ }).isVisible(), "depois do A2: descanso de 1 min");
  await preencher(r2.locator("fieldset").nth(0), "50", "10");
  await preencher(r2.locator("fieldset").nth(1), "40", "12");

  console.log("\n[9] Cenário 7: myo-reps");
  const myo = a.locator("fieldset", { hasText: "Myo-reps" }).first();
  await myo.getByLabel("Carga (kg) · ativação").fill("100");
  await myo.getByLabel("Reps · ativação").fill("15");
  for (const [k, r] of [[1, "4"], [2, "4"], [3, "3"], [4, "3"]]) await myo.getByLabel(`Bloco ${k}: repetições`).fill(r);
  ok(await myo.getByRole("button", { name: /Pausa 5 s/ }).isVisible(), "myo-reps tem botão da pausa curta");

  console.log("\n[10] Cenário 4: isométrico com cronômetro");
  const iso = a.locator("fieldset", { hasText: "Cronometrar 30 s" }).nth(1);
  ok((await iso.getByLabel("Repetições", { exact: true }).count()) === 0 && (await iso.getByLabel("Tempo feito (s)").count()) === 1, "isométrico pede tempo, não repetições");
  await iso.getByRole("button", { name: "▶ Cronometrar 30 s" }).click();
  await a.getByRole("timer").waitFor();
  await esperar(3200);
  await a.getByRole("button", { name: "Encerrar" }).click();
  await a.getByRole("timer").waitFor({ state: "detached" });
  const feito = Number(await iso.getByLabel("Tempo feito (s)").inputValue());
  ok(feito >= 2 && feito <= 5, `tempo efetivamente cronometrado registrado (${feito} s)`);

  console.log("\n[11] Cenário 3: HIIT");
  await a.getByRole("button", { name: "▶ Iniciar protocolo" }).click();
  const cardio = a.getByRole("timer", { name: "Cronômetro do cardio" });
  await cardio.getByText("Caminhada", { exact: true }).waitFor();
  const txtCardio = (await cardio.textContent()).replace(/\s+/g, " ");
  console.log("    texto:", JSON.stringify(txtCardio.slice(0, 40)));
  ok(/Rodada\s?[12]\s?de\s?2/.test(txtCardio), "cronômetro mostra etapa atual e rodada");
  await cardio.getByText("Corrida", { exact: true }).waitFor({ timeout: 8000 });
  ok(await cardio.getByText("Forte · 10 km/h").isVisible(), "etapa de corrida mostra intensidade e velocidade");
  await cardio.getByText("Rodada 2 de 2").waitFor({ timeout: 8000 });
  ok(true, "passou para a 2ª rodada");
  await cardio.getByText("Cardio concluído!").waitFor({ timeout: 15000 });
  await a.getByLabel("FC média").fill("150");
  await a.getByText("✓ Tudo salvo").waitFor();
  const reg = JSON.parse(sql(`select cardio_registro from sessao_exercicios where sessao_id='${sessaoId}' and tipo='cardio'`));
  ok(reg.rodadas === 2 && reg.duracao_seg >= 12 && reg.duracao_seg <= 24 && reg.fc_media === 150, "cardio registrado: tempo, rodadas e FC " + JSON.stringify(reg));

  console.log("\n[12] Cenário 14: observações sem alça");
  const alcas = await a.locator("textarea").evaluateAll((els) => els.map((e) => getComputedStyle(e).resize));
  ok(alcas.length > 0 && alcas.every((r) => r === "none"), `nenhum campo de observação tem alça de redimensionar (${alcas.length} campos)`);
  const obs = a.getByLabel("Observações deste exercício").first();
  await obs.fill("Linha 1\nLinha 2\nLinha 3");
  const altura = await obs.evaluate((e) => e.clientHeight);
  ok(altura >= 60, `campo cresce sozinho com o texto (${altura}px)`);
  await obs.blur();
  await a.getByText("✓ Tudo salvo").waitFor();
  ok(sql(`select observacoes_aluno from sessao_exercicios where sessao_id='${sessaoId}' and origem_id=${te("supino")}`) === "Linha 1\nLinha 2\nLinha 3", "observação salva normalmente");
  await a.screenshot({ path: `${FOTOS}/p04-aluno-treino.png`, fullPage: true });

  console.log("\n[13] Cenários 5 e 15: séries válidas no fim, no banco, no PDF e nos relatórios");
  ok(await a.getByText("8 de 12 válidas").isVisible(), "cabeçalho conta só séries válidas (+ cardio): 8 de 12");
  await a.getByRole("button", { name: "Finalizar treino" }).click();
  const dlg = a.getByRole("dialog");
  ok(await dlg.getByText("Séries válidas").isVisible() && await dlg.getByText("7 de 11").isVisible(), "resumo final: 7 de 11 séries válidas");
  ok(await dlg.getByText("Aquecimento / preparo / extra").isVisible(), "aquecimentos aparecem separados, fora do volume");
  await dlg.getByRole("button", { name: "Confirmar e gerar PDF" }).click();
  await a.waitForURL(/\/s\//, { waitUntil: "commit" });
  ok(sql(`select validas_feitas || '|' || validas_prescritas || '|' || outras_feitas from sessoes_volume where sessao_id='${sessaoId}'`) === "7|11|2", "banco (sessoes_volume): 7 válidas de 11, 2 aquecimentos fora");
  ok(await a.getByText("de 11 séries válidas").isVisible(), "tela de conclusão mostra séries válidas");
  const baixar = a.getByRole("button", { name: "Baixar PDF" });
  await a.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent === "Baixar PDF" && !b.disabled), null, { timeout: 30000 });
  const [download] = await Promise.all([a.waitForEvent("download"), baixar.click()]);
  await download.saveAs(`${FOTOS}/p-relatorio.pdf`);
  const pdf = execFileSync("pdftotext", ["-layout", `${FOTOS}/p-relatorio.pdf`, "-"], { encoding: "utf8" });
  for (const t of ["7 de 11", "Redução 1: 32 kg × 6", "Substituiu Supino reto", "Blocos: 4 + 4 + 3 + 3 reps", "Esteira", "(aquecimento)"])
    ok(pdf.includes(t), `PDF contém "${t}"`);

  console.log("\n[14] Histórico e relatórios do profissional");
  await p.goto(`${BASE}/admin/sessoes/${sessaoId}`);
  ok(await p.getByText(`Substituiu Supino reto ${sx} (ocupado)`).isVisible(), "histórico identifica a substituição e o original");
  ok(await p.getByLabel("Volume do treino").getByText("7 de 11").isVisible(), "detalhe da sessão: 7 de 11 séries válidas");
  ok(await p.getByText("prescrita 7 · acima").isVisible(), "profissional vê a PSE acima do prescrito");
  await p.screenshot({ path: `${FOTOS}/p05-admin-sessao.png`, fullPage: true });
  await p.goto(`${BASE}/admin/sessoes?aluno=${alunoId}`);
  ok(await p.getByRole("cell", { name: "7 de 11" }).isVisible(), "lista do histórico mostra séries válidas");
  await p.goto(`${BASE}/admin/alunos/${alunoId}`);
  ok(await p.getByLabel("Volume de séries válidas").getByText("7").first().isVisible(), "página do aluno mostra o volume de séries válidas");

  // Alterar a prescrição não muda o histórico
  await p.goto(`${BASE}/admin/treinos/${treinoId}`);
  await itens.nth(0).getByLabel("Meta de carga", { exact: true }).fill("35 kg");
  await itens.nth(0).getByLabel("Tipo da série").nth(2).selectOption("aquecimento");
  await p.getByRole("button", { name: "Salvar alterações" }).click();
  await p.getByText("Treino salvo.", { exact: false }).waitFor();
  ok(sql(`select carga_meta from sessao_exercicios where sessao_id='${sessaoId}' and origem_id=${te("supino")}`) === "30 kg", "mudar a meta na ficha não altera o treino já feito");
  ok(sql(`select validas_feitas from sessoes_volume where sessao_id='${sessaoId}'`) === "7", "mudar o tipo da série na ficha não altera a contagem antiga");

  // Bi-set se desfaz sozinho se os exercícios forem separados
  await itens.nth(2).getByRole("button", { name: "Mover exercício para baixo" }).click();
  ok((await p.getByText("Bi-set A1").count()) === 0, "mover um exercício do bi-set para longe desfaz o agrupamento");
  await p.reload();

  console.log("\n[15] Segurança");
  const anon = sql("select 1") && "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
  const r1 = await fetch("http://127.0.0.1:54321/rest/v1/treino_substitutos?select=*", { headers: { apikey: anon } });
  const c1 = await r1.json();
  ok(Array.isArray(c1) ? c1.length === 0 : r1.status >= 400, "chave pública não lê substituições");
  const r2b = await fetch("http://127.0.0.1:54321/rest/v1/sessoes_volume?select=*", { headers: { apikey: anon } });
  const c2 = await r2b.json();
  ok(Array.isArray(c2) ? c2.length === 0 : r2b.status >= 400, "chave pública não lê o volume das sessões");
  // aluno tenta registrar um substituto que não foi prescrito
  await a.goto(`${BASE}/a/${token}/t/${treinoId}`);
  await a.getByRole("button", { name: "Iniciar treino" }).first().click();
  await a.getByRole("heading", { name: "Sequência do bi-set" }).waitFor();
  const s2 = sql(`select id from sessoes where aluno_id='${alunoId}' and status='em_andamento'`);
  const e2 = sql(`select id from sessao_exercicios where sessao_id='${s2}' and origem_id=${te("supino")}`);
  const falso = await fetch(`${BASE}/api/aluno`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ acao: "salvar", token, sessaoId: s2, dados: { exercicios: [{ id: e2, substituicao: { exercicio_id: lib.legpress, motivo: "ocupado" } }] } }),
  });
  ok(falso.status === 422, "aluno não consegue registrar substituto que não foi prescrito (422)");

  console.log(`\nTODOS OS ${passos} TESTES DA PRESCRIÇÃO AVANÇADA PASSARAM`);
} finally {
  await browser.close();
}
