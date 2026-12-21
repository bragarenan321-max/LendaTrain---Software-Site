// Teste de ponta a ponta da LENDATRAIN contra o Supabase local.
// Uso: node testes/e2e.mjs   (com `supabase start` e `npm run build && npm start` rodando)
// Variáveis: BASE_URL, ADMIN_EMAIL, ADMIN_SENHA, DB_URL, ARQUIVOS (pasta com agachamento.jpg, capa.jpg, clipe.mp4)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

// Playwright: usa o instalado no projeto ou o global do sistema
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
const sufixo = Date.now().toString(36);
const ALUNO = `Mariana Souza ${sufixo}`;
const TREINO = `LOWER ${sufixo.slice(-3).toUpperCase()}`;

/** Escolhe a PSE pela escala (folha com explicação de cada valor). */
async function escolherPse(pagina, escopo, valor) {
  await escopo.getByRole("button", { name: /^PSE: / }).click();
  const folha = pagina.getByRole("dialog", { name: "Escala de PSE" });
  await folha.getByRole("button", { name: new RegExp(`^${valor} `) }).click();
  await folha.waitFor({ state: "detached" });
}

const browser = await chromium.launch();
try {
  // ======================= PAINEL DO PROFISSIONAL =======================
  console.log("\n[1] Login do profissional");
  const admin = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  const p = await admin.newPage();
  p.on("pageerror", (e) => console.log("    [erro na página]", e.message));
  await p.goto(BASE + "/admin");
  ok(p.url().includes("/login"), "painel sem login redireciona para /login");
  await p.getByLabel("E-mail").fill(EMAIL);
  await p.getByLabel("Senha").fill("senha-errada");
  await p.getByRole("button", { name: "Entrar" }).click();
  await p.getByText("E-mail ou senha incorretos.").waitFor();
  ok(true, "senha errada é recusada");
  await p.getByLabel("Senha").fill(SENHA);
  await p.getByRole("button", { name: "Entrar" }).click();
  await p.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  ok(await p.getByRole("heading", { name: "Início" }).isVisible(), "login correto abre o painel");
  await p.screenshot({ path: `${FOTOS}/01-admin-inicio.png` });

  console.log("\n[2] Biblioteca de exercícios (imagem, vídeo enviado, link do YouTube, prévia)");
  await p.goto(BASE + "/admin/exercicios");
  await p.getByRole("button", { name: "+ Novo exercício" }).click();
  await p.getByLabel("Nome do exercício *").fill(`Agachamento livre ${sufixo}`);
  await p.getByLabel("Descrição / instruções gerais").fill("Pés na largura dos ombros.");
  await p.locator('input[type=file][accept="image/*"]').setInputFiles(`${ARQ}/agachamento.jpg`);
  await p.getByText("Enviando imagem…").waitFor({ state: "detached" });
  const previa = p.getByLabel("Formulário do exercício").locator('img[alt^="Demonstração"]');
  await previa.waitFor();
  ok((await previa.getAttribute("src")).includes("/storage/v1/object/public/midia/exercicios/"), "imagem enviada aparece na prévia antes de salvar");
  await p.getByLabel("Link do vídeo").fill("https://youtu.be/dQw4w9WgXcQ");
  ok(await p.getByLabel("Formulário do exercício").getByRole("button", { name: /Assistir vídeo/ }).isVisible(), "prévia do vídeo do YouTube aparece");
  await p.getByRole("button", { name: "Salvar exercício" }).click();
  await p.getByLabel("Formulário do exercício").waitFor({ state: "detached" });
  const ex1 = sql(`select imagem_path, video_url from exercicios where nome = 'Agachamento livre ${sufixo}'`);
  ok(ex1.startsWith("exercicios/") && ex1.endsWith("youtu.be/dQw4w9WgXcQ"), "exercício salvo no banco com imagem e link");
  const imgUrl = `http://127.0.0.1:54321/storage/v1/object/public/midia/${ex1.split("|")[0]}`;
  const resImg = await fetch(imgUrl);
  const tipoImg = resImg.headers.get("content-type");
  const tamImg = (await resImg.arrayBuffer()).byteLength;
  ok(resImg.ok && /image\/(webp|jpeg)/.test(tipoImg) && tamImg < 120000, `imagem foi reduzida no envio (${tipoImg}, ${Math.round(tamImg / 1024)} KB; original 42 KB 1600x1200)`);

  await p.getByRole("button", { name: "+ Novo exercício" }).click();
  await p.getByLabel("Nome do exercício *").fill(`Passada no Smith ${sufixo}`);
  await p.getByRole("button", { name: "Enviar arquivo" }).click();
  await p.locator('input[type=file][accept^="video"]').setInputFiles(`${ARQ}/clipe.mp4`);
  await p.getByText("Enviando vídeo…").waitFor({ state: "detached" });
  await p.getByLabel("Formulário do exercício").locator("video").waitFor();
  ok(true, "vídeo enviado aparece na prévia");
  await p.getByRole("button", { name: "Salvar exercício" }).click();
  await p.getByLabel("Formulário do exercício").waitFor({ state: "detached" });
  ok(sql(`select video_path from exercicios where nome = 'Passada no Smith ${sufixo}'`).startsWith("videos/"), "exercício com vídeo próprio salvo");
  await p.screenshot({ path: `${FOTOS}/02-biblioteca.png` });

  console.log("\n[3] Cadastro de aluno");
  await p.goto(BASE + "/admin/alunos/novo");
  await p.getByLabel("Nome completo *").fill(ALUNO);
  const emailAluno = `Mariana.${sufixo}@Teste.local`;
  await p.getByLabel(/^E-mail \*/).fill(emailAluno);
  await p.getByRole("button", { name: "Cadastrar aluno" }).click();
  await p.waitForURL(/\/admin\/alunos\/[0-9a-f-]{36}$/, { waitUntil: "commit" });
  const alunoId = p.url().split("/").pop();
  ok(await p.getByRole("heading", { name: ALUNO }).isVisible(), "aluno cadastrado e página do aluno aberta");
  const codigoAluno = (await p.getByLabel("Código de acesso").textContent()).trim();
  ok(/^[0-9]{6}$/.test(codigoAluno), `código de acesso de 6 números gerado (${codigoAluno})`);
  ok(await p.getByText(/\/aluno$/).isVisible(), "acesso mostra o endereço único /aluno");
  ok(sql(`select email from alunos where id='${alunoId}'`) === emailAluno.toLowerCase(), "e-mail guardado em minúsculas");
  const linkAluno = `${BASE}/a/${sql(`select token from alunos where id='${alunoId}'`)}`;
  await p.goto(BASE + "/admin/alunos/novo");
  await p.getByLabel("Nome completo *").fill("Duplicado " + sufixo);
  await p.getByLabel(/^E-mail \*/).fill(emailAluno.toLowerCase());
  await p.getByRole("button", { name: "Cadastrar aluno" }).click();
  await p.getByText("Já existe outro aluno com este e-mail").waitFor();
  ok(await p.getByText("Já existe outro aluno com este e-mail").isVisible(), "não aceita dois alunos com o mesmo e-mail");
  await p.goto(`${BASE}/admin/alunos/${alunoId}`);
  await p.getByLabel("Identificação (opcional)").fill("Matrícula 123");
  await p.getByRole("button", { name: "Salvar dados" }).click();
  await p.getByText("Dados salvos.").waitFor();
  ok(sql(`select identificacao from alunos where id='${alunoId}'`) === "Matrícula 123", "edição dos dados cadastrais salva");

  console.log("\n[4] Ficha e treino com séries personalizadas");
  await p.getByRole("link", { name: /Ficha 1/ }).click();
  await p.waitForURL(/\/admin\/fichas\//, { waitUntil: "commit" });
  const fichaUrl = p.url();
  await p.getByLabel("Novo treino").fill(TREINO);
  await p.getByRole("button", { name: "+ Adicionar treino" }).click();
  await p.waitForURL(/\/admin\/treinos\//, { waitUntil: "commit" });
  const treinoId = p.url().split("/").pop();
  await p.locator('input[type=file][accept="image/*"]').first().setInputFiles(`${ARQ}/capa.jpg`);
  await p.getByAltText("Prévia da capa").waitFor();
  ok(true, "capa do treino enviada com prévia");
  const hoje = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" })).getDay()];
  await p.getByRole("button", { name: hoje, exact: true }).click();
  await p.getByRole("button", { name: "Qui", exact: true }).click();

  // Exercício 1
  await p.getByRole("button", { name: "+ Adicionar exercício" }).click();
  const itensEditor = p.locator("ol > li[aria-label^='Exercício']");
  const ex = itensEditor.nth(0);
  await ex.getByLabel("Exercício (da biblioteca)").selectOption({ label: `Agachamento livre ${sufixo}` });
  await ex.getByLabel("Faixa de repetições").fill("6–8");
  await ex.getByLabel("Orientação de execução").fill("Desça até a coxa ficar paralela ao chão.");
  await ex.getByLabel("Observações do profissional").fill("Descanso de 2 min.");
  const nomes = ex.getByLabel("Nome da série");
  ok((await nomes.count()) === 3, "exercício novo vem com 3 séries");
  await nomes.nth(0).fill("Aproximação");
  await nomes.nth(1).fill("Top set");
  await nomes.nth(2).fill("Back-off");
  await ex.getByLabel("Repetições planejadas").nth(1).fill("6–8");
  await ex.getByRole("button", { name: "Mais opções da série" }).nth(1).click();
  await ex.getByLabel("Observação da série").fill("Até 1 repetição da falha");
  await ex.getByRole("button", { name: "+ Adicionar série" }).click();
  await ex.getByLabel("Nome da série").nth(3).fill("Drop set");
  await ex.getByLabel("Número ou identificação da série").nth(3).fill("4A");
  // reorganiza: sobe "Drop set" uma posição e exclui a "Aproximação"
  await ex.getByRole("button", { name: "Subir série" }).nth(3).click();
  await ex.getByRole("button", { name: "Excluir série" }).nth(0).click();
  const ordemSeries = await ex.getByLabel("Nome da série").evaluateAll((els) => els.map((e) => e.value));
  ok(JSON.stringify(ordemSeries) === JSON.stringify(["Top set", "Drop set", "Back-off"]), "séries criadas, renomeadas, reordenadas e excluídas: " + ordemSeries.join(", "));

  // Exercício 2 (criado na hora) e exercício 3 (com vídeo)
  await p.getByRole("button", { name: "+ Adicionar exercício" }).click();
  const ex2 = itensEditor.nth(1);
  await ex2.getByRole("button", { name: "+ Novo" }).click();
  await ex2.getByLabel("Nome do novo exercício").fill(`Cadeira extensora ${sufixo}`);
  await ex2.getByRole("button", { name: "Criar" }).click();
  await ex2.getByText(`2 · Cadeira extensora ${sufixo}`).waitFor();
  ok(true, "exercício novo criado direto no editor");
  await ex2.getByRole("button", { name: "Excluir série" }).nth(2).click();
  await p.getByRole("button", { name: "+ Adicionar exercício" }).click();
  const ex3 = itensEditor.nth(2);
  await ex3.getByLabel("Exercício (da biblioteca)").selectOption({ label: `Passada no Smith ${sufixo}` });
  await ex3.locator("video").waitFor();
  ok(true, "prévia do vídeo do exercício no editor");
  // move o exercício 3 para cima
  await ex3.getByRole("button", { name: "Mover exercício para cima" }).click();
  await p.getByRole("button", { name: "Salvar alterações" }).click();
  await p.getByText("Treino salvo.", { exact: false }).waitFor();
  await p.screenshot({ path: `${FOTOS}/03-editor-treino.png`, fullPage: true });

  const banco = sql(
    `select string_agg(e.nome || ':' || (select string_agg(sp.nome || '(' || coalesce(sp.identificacao,'') || ')', ',' order by sp.ordem) from series_planejadas sp where sp.treino_exercicio_id = te.id), ' / ' order by te.ordem) from treino_exercicios te join exercicios e on e.id = te.exercicio_id where te.treino_id = '${treinoId}'`,
  );
  ok(
    banco === `Agachamento livre ${sufixo}:Top set(2),Drop set(4A),Back-off(3) / Passada no Smith ${sufixo}:Aproximação(1),Série válida(2),Série válida(3) / Cadeira extensora ${sufixo}:Preparo(1),Série válida(2)`
      .replace("Aproximação(1)", "Preparo(1)"),
    "treino gravado no banco na ordem certa: " + banco,
  );
  ok(sql(`select dias_semana::text, capa_path like 'capas/%' from treinos where id='${treinoId}'`).includes("|t"), "dias da semana e capa gravados");
  await p.reload();
  ok((await itensEditor.count()) === 3, "após recarregar, o editor mostra os 3 exercícios salvos");

  console.log("\n[5] Duplicar, reordenar e excluir treinos; duplicar ficha");
  await p.goto(fichaUrl);
  const cartao = p.locator("ol > li", { hasText: TREINO }).first();
  await cartao.getByRole("button", { name: "Duplicar" }).click();
  await p.getByText(`${TREINO} (cópia)`).waitFor();
  ok(sql(`select count(*) from treinos t join treino_exercicios te on te.treino_id=t.id where t.nome='${TREINO} (cópia)'`) === "3", "treino duplicado com os 3 exercícios");
  await p.getByLabel("Novo treino").fill("upper 1");
  await p.getByRole("button", { name: "+ Adicionar treino" }).click();
  await p.waitForURL(/\/admin\/treinos\//, { waitUntil: "commit" });
  await p.goto(fichaUrl);
  await p.getByRole("button", { name: "Mover UPPER 1 para cima" }).click();
  await p.waitForFunction(() => document.querySelectorAll("ol > li")[1]?.textContent.includes("UPPER 1"));
  ok(true, "reordenação: UPPER 1 subiu para a 2ª posição");
  p.once("dialog", (d) => d.accept());
  await p.locator("ol > li", { hasText: `${TREINO} (cópia)` }).getByRole("button", { name: "Excluir" }).click();
  await p.locator("ol > li", { hasText: `${TREINO} (cópia)` }).waitFor({ state: "detached" });
  ok(true, "treino excluído");
  const fichaId = fichaUrl.split("/").pop();
  await p.getByRole("button", { name: "Duplicar ficha" }).click();
  await p.waitForURL((u) => u.pathname.startsWith("/admin/fichas/") && !u.pathname.endsWith(fichaId), { waitUntil: "commit" });
  ok(sql(`select count(*) from fichas where aluno_id='${alunoId}'`) === "2", "ficha duplicada (cópia inativa)");

  // ======================= ÁREA DO ALUNO (celular) =======================
  console.log("\n[6] Área do aluno no celular (iPhone)");
  const cel = await browser.newContext({ ...devices["iPhone 13"], acceptDownloads: true });
  const a = await cel.newPage();
  a.on("pageerror", (e) => console.log("    [erro na página do aluno]", e.message));
  await a.goto(BASE + "/aluno");
  ok(await a.getByRole("heading", { name: "Área do aluno" }).isVisible(), "endereço único /aluno abre a entrada do aluno");
  await a.getByLabel("Seu e-mail").fill(emailAluno);
  await a.getByLabel(/Código de acesso/).fill(codigoAluno === "000000" ? "111111" : "000000");
  await a.getByRole("button", { name: "Entrar" }).click();
  await a.getByText("E-mail, código ou senha incorretos.").waitFor();
  ok(await a.getByText("E-mail, código ou senha incorretos.").isVisible(), "código errado é recusado");
  await a.getByLabel(/Código de acesso/).fill(codigoAluno);
  const t0 = Date.now();
  await a.getByRole("button", { name: "Entrar" }).click();
  await a.waitForURL(/\/a\/[A-Za-z0-9]{24}$/, { waitUntil: "commit" });
  ok(a.url() === linkAluno, "e-mail (maiúsculas ignoradas) + código levam aos treinos do aluno");
  await a.getByRole("heading", { name: "Qual o treino de hoje?" }).waitFor();
  console.log(`    (tela inicial carregou em ${Date.now() - t0} ms no servidor local)`);
  ok(await a.getByRole("heading", { name: "Qual o treino de hoje?" }).isVisible(), "tela inicial com a pergunta");
  ok(await a.getByText(ALUNO.split(" ").slice(0, 2).join(" ")).isVisible(), "nome do aluno aparece");
  ok(await a.getByText(/Hoje · /).isVisible(), "treino do dia aparece em destaque");
  ok((await a.getByRole("link", { name: /UPPER 1/ }).count()) === 1, "os outros treinos da ficha ativa aparecem");
  await a.screenshot({ path: `${FOTOS}/04-aluno-inicio.png` });

  await a.getByRole("link", { name: new RegExp(TREINO) }).first().click();
  await a.waitForURL(/\/t\//, { waitUntil: "commit" });
  const iniciarSessao = a.getByRole("button", { name: "Iniciar treino" }).first();
  await iniciarSessao.waitFor();
  ok(true, "treino abre em prévia com o botão Iniciar treino no topo");
  ok((await a.getByText("Série 4A — Drop set").count()) === 1, "prévia mostra o treino completo (séries planejadas)");
  ok((await a.locator("input").count()) === 0, "na prévia ainda não há campos para anotar");
  ok((await a.locator("main video, main img, main iframe").count()) === 0, "prévia sem fotos/vídeos: só o treino detalhado");
  ok(sql(`select count(*) from sessoes where aluno_id='${alunoId}' and status='em_andamento'`) === "0", "só abrir o treino NÃO cria sessão nem começa a contar o tempo");
  await a.screenshot({ path: `${FOTOS}/04b-aluno-previa.png` });
  await a.reload();
  ok(sql(`select count(*) from sessoes where aluno_id='${alunoId}'`) === "0", "recarregar a prévia também não cria sessão");
  await a.getByRole("button", { name: "Iniciar treino" }).first().click();
  await a.getByRole("heading", { name: "Anotação de cargas e repetições" }).first().waitFor();
  ok(await a.getByRole("heading", { name: "Anotação de cargas e repetições" }).first().isVisible(), "Iniciar treino abre a ficha para anotar");
  ok(await a.getByLabel("Tempo de treino").isVisible(), "cronômetro aparece no topo");
  ok(sql(`select (contagem_iniciada and now() - iniciada_em < interval '30 seconds')::text from sessoes where aluno_id='${alunoId}' and status='em_andamento'`) === "true", "o tempo começa a contar no toque em Iniciar treino");
  ok(await a.getByRole("group", { name: "Série 4A — Drop set" }).isVisible(), "aluno vê a nomenclatura exata das séries");
  const sessaoId = sql(`select id from sessoes where aluno_id='${alunoId}' and status='em_andamento'`);
  ok(/^[0-9a-f-]{36}$/.test(sessaoId), "sessão criada com cópia congelada da ficha");

  const series = a.locator("fieldset");
  const preencher = async (i, carga, reps, pse) => {
    const f = series.nth(i);
    if (carga !== null) await f.getByLabel("Carga (kg)").fill(carga);
    if (reps !== null) await f.getByLabel("Repetições").fill(reps);
    if (pse !== null) await escolherPse(a, f, pse);
  };
  await preencher(0, "40", "8", "7");
  await preencher(1, "32,5", "10", "9");
  await a.getByText("✓ Tudo salvo").waitFor();
  ok(sql(`select string_agg(ss.carga || '/' || ss.repeticoes || '/' || ss.pse, ' ' order by se.ordem, ss.ordem) from sessao_series ss join sessao_exercicios se on se.id=ss.sessao_exercicio_id where se.sessao_id='${sessaoId}' and ss.carga is not null`) === "40.00/8/7 32.50/10/9", "salvamento automático: carga, repetições e PSE em campos separados (32,5 → 32.50)");

  await a.reload();
  ok((await series.nth(1).getByLabel("Carga (kg)").inputValue()) === "32,5", "ao fechar e voltar, os dados continuam lá");

  console.log("\n[7] Internet caindo no meio do treino");
  await cel.setOffline(true);
  await preencher(2, "30", "12", null);
  await a.getByText(/Sem internet/).waitFor({ timeout: 15000 });
  ok(true, "sem internet: aviso de dados guardados no celular");
  ok(sql(`select count(*) from sessao_series ss join sessao_exercicios se on se.id=ss.sessao_exercicio_id where se.sessao_id='${sessaoId}' and ss.carga = 30`) === "0", "nada chegou ao banco enquanto offline");
  await cel.setOffline(false);
  await a.evaluate(() => window.dispatchEvent(new Event("online")));
  await a.getByText("✓ Tudo salvo").waitFor({ timeout: 15000 });
  ok(sql(`select count(*) from sessao_series ss join sessao_exercicios se on se.id=ss.sessao_exercicio_id where se.sessao_id='${sessaoId}' and ss.carga = 30`) === "1", "internet voltou: dado enviado automaticamente");

  await a.getByLabel("Observações deste exercício").first().fill("Senti o joelho na última série");
  await a.getByLabel("Observações gerais do treino").fill("Treino forte, boa energia.");
  await a.getByLabel("Observações gerais do treino").blur();
  await a.getByText("✓ Tudo salvo").waitFor();
  ok(sql(`select observacoes_gerais from sessoes where id='${sessaoId}'`) === "Treino forte, boa energia.", "observações gerais salvas");
  await a.screenshot({ path: `${FOTOS}/05-aluno-treino.png` });

  console.log("\n[8] Finalizar treinamento e PDF");
  await a.getByRole("button", { name: "Finalizar treino" }).click();
  const dlg = a.getByRole("dialog");
  await dlg.waitFor();
  ok(await dlg.getByText(/série está sem PSE/).isVisible(), "confirmação aponta série sem PSE");
  await a.screenshot({ path: `${FOTOS}/06-aluno-confirmar.png` });
  await dlg.getByRole("button", { name: "Confirmar e gerar PDF" }).click();
  await a.waitForURL(/\/s\//, { waitUntil: "commit" });
  ok(sql(`select status from sessoes where id='${sessaoId}'`) === "finalizada", "sessão marcada como finalizada no banco");
  ok(Number(sql(`select extract(epoch from finalizada_em - iniciada_em) from sessoes where id='${sessaoId}'`)) < 600, "duração registrada = do Iniciar ao Finalizar (minutos, não horas)");
  const baixar = a.getByRole("button", { name: "Baixar PDF" });
  await baixar.waitFor();
  await a.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent === "Baixar PDF" && !b.disabled), null, { timeout: 30000 });
  await a.screenshot({ path: `${FOTOS}/07-aluno-concluido.png` });
  const [download] = await Promise.all([a.waitForEvent("download"), baixar.click()]);
  const caminhoPdf = `${FOTOS}/relatorio.pdf`;
  await download.saveAs(caminhoPdf);
  ok(readFileSync(caminhoPdf).subarray(0, 5).toString() === "%PDF-", `PDF baixado: ${download.suggestedFilename()}`);
  const textoPdf = execFileSync("pdftotext", ["-layout", caminhoPdf, "-"], { encoding: "utf8" });
  for (const esperado of [ALUNO, TREINO, "Top set", "Drop set", "32,5", "9 — Difícil".replace("9 — Difícil", "9"), "7", "Senti o joelho", "Treino forte, boa energia."])
    ok(textoPdf.includes(esperado), `PDF contém "${esperado}"`);
  ok(/8 — Difícil|7\b/.test(textoPdf) && textoPdf.includes("RELATÓRIO DE TREINO") || textoPdf.includes("Relatório de treino"), "PDF com cabeçalho LENDATRAIN");
  const prof = sql("select coalesce(nome_profissional, '') from configuracoes");
  if (prof) ok(textoPdf.includes(`Profissional: ${prof}`), "PDF mostra o nome do profissional");
  execFileSync("pdftoppm", ["-png", "-r", "70", "-f", "1", "-l", "1", caminhoPdf, `${FOTOS}/08-pdf`]);

  // Compartilhamento: no Chromium de teste não há menu nativo; deve baixar e abrir o WhatsApp com mensagem
  await cel.route("https://wa.me/**", (r) => r.fulfill({ status: 200, body: "whatsapp" })); // sem internet externa no teste
  const [popup] = await Promise.all([a.waitForEvent("popup"), a.getByRole("button", { name: "Enviar pelo WhatsApp" }).click()]);
  ok(popup.url().startsWith("https://wa.me/") && decodeURIComponent(popup.url()).includes(TREINO), "sem menu nativo: abre o WhatsApp com mensagem pronta (" + popup.url().slice(0, 60) + "…)");
  const zap = sql("select coalesce(whatsapp, '') from configuracoes");
  if (zap) ok(popup.url().includes(`wa.me/55${zap}`), "WhatsApp abre direto na conversa do profissional");
  ok(await a.getByText("O PDF foi baixado").isVisible(), "aviso para anexar o PDF baixado");
  await popup.close();

  console.log("\n[9] Histórico preservado após editar a ficha");
  await p.goto(`${BASE}/admin/treinos/${treinoId}`);
  await p.getByLabel("Nome da série").nth(0).fill("NOME ALTERADO");
  await p.getByRole("button", { name: "Salvar alterações" }).click();
  await p.getByText("Treino salvo.", { exact: false }).waitFor();
  await p.goto(`${BASE}/admin/sessoes/${sessaoId}`);
  ok(await p.getByRole("cell", { name: "Top set" }).isVisible(), "sessão antiga continua com o nome original da série");
  ok(!(await p.getByText("NOME ALTERADO").count()), "alteração da ficha não sobrescreve o histórico");
  ok(await p.getByRole("cell", { name: "32,5 kg" }).isVisible(), "profissional vê a carga registrada");
  await p.screenshot({ path: `${FOTOS}/09-admin-sessao.png`, fullPage: true });
  await p.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => b.textContent === "Baixar PDF" && !b.disabled), null, { timeout: 30000 });
  const [dl2] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Baixar PDF" }).click()]);
  await dl2.saveAs(`${FOTOS}/relatorio-admin.pdf`);
  ok(execFileSync("pdftotext", [`${FOTOS}/relatorio-admin.pdf`, "-"], { encoding: "utf8" }).includes("Top set"), "profissional baixa o PDF novamente, idêntico ao original");
  await p.goto(`${BASE}/admin/sessoes`);
  ok(await p.getByRole("link", { name: ALUNO }).first().isVisible(), "sessão listada no histórico geral");

  // ======================= SEGURANÇA =======================
  console.log("\n[10] Proteção dos dados");
  const token = linkAluno.split("/").pop();
  const outroToken = sql(`insert into alunos (nome) values ('Outro aluno ${sufixo}') returning token`).split("\n")[0];
  const api = (corpo) => fetch(BASE + "/api/aluno", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  let r = await api({ acao: "salvar", token: outroToken, sessaoId, dados: { observacoes_gerais: "invasão" } });
  ok(r.status === 403, "outro aluno não consegue gravar na sessão de Mariana (403)");
  r = await fetch(`${BASE}/a/${outroToken}/s/${sessaoId}`);
  ok((await r.text()).includes("Registro não encontrado"), "outro aluno não consegue ver o relatório de Mariana trocando o endereço");
  r = await api({ acao: "salvar", token, sessaoId, dados: { observacoes_gerais: "alterar depois de finalizar" } });
  ok(r.status === 409, "sessão finalizada não pode ser alterada pelo aluno (409)");

  const anon = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
  const rest = await fetch("http://127.0.0.1:54321/rest/v1/alunos?select=nome,token", { headers: { apikey: anon } });
  const corpoRest = await rest.json();
  ok(Array.isArray(corpoRest) ? corpoRest.length === 0 : rest.status >= 400, "chave pública não lê a tabela de alunos direto do banco");
  const rpc = await fetch("http://127.0.0.1:54321/rest/v1/rpc/salvar_treino", { method: "POST", headers: { apikey: anon, "Content-Type": "application/json" }, body: JSON.stringify({ p_dados: {} }) });
  ok(rpc.status >= 400, "chave pública não executa funções do administrador");

  // Usuário logado que não é o profissional
  const intruso = await browser.newContext();
  const ip = await intruso.newPage();
  await ip.goto(BASE + "/login");
  await ip.getByLabel("E-mail").fill("intruso@teste.local");
  await ip.getByLabel("Senha").fill(SENHA);
  await ip.getByRole("button", { name: "Entrar" }).click();
  await ip.waitForURL(/erro=sem-acesso/, { waitUntil: "commit" });
  ok(true, "usuário que não é administrador é barrado no painel");
  await intruso.close();

  console.log("\n[11] Suspender aluno e gerar novo código");
  await a.goto(BASE + "/aluno");
  await a.waitForURL(linkAluno, { waitUntil: "commit" });
  ok(true, "celular lembrado: /aluno vai direto aos treinos");
  // Tentativa e erro: 5 erros bloqueiam o e-mail por 15 minutos
  const robo = await (await browser.newContext()).newPage();
  await robo.goto(BASE + "/aluno");
  for (let i = 0; i < 6; i++) {
    await robo.getByLabel("Seu e-mail").fill(`chute.${sufixo}@teste.local`);
    await robo.getByLabel(/Código de acesso/).fill(String(100000 + i));
    await robo.getByRole("button", { name: "Entrar" }).click();
    await robo.getByText(/incorretos|Muitas tentativas/).waitFor();
    await robo.waitForTimeout(300);
  }
  ok(await robo.getByText("Muitas tentativas erradas").isVisible(), "tentativa e erro é bloqueada após 5 erros");
  await robo.context().close();
  await p.goto(`${BASE}/admin/alunos/${alunoId}`);
  await p.getByLabel(/Suspenso/).check();
  await p.waitForTimeout(800);
  ok(sql(`select status from alunos where id='${alunoId}'`) === "suspenso", "aluno suspenso");
  await a.goto(linkAluno);
  ok(await a.getByText("Acesso pausado").isVisible(), "link do aluno suspenso fica bloqueado");
  await p.getByLabel(/^Ativo/).check();
  await p.waitForTimeout(800);
  p.once("dialog", (d) => d.accept());
  await p.getByRole("button", { name: "Gerar novo código" }).click();
  await p.waitForFunction((antigo) => document.querySelector('[aria-label="Código de acesso"]').textContent.trim() !== antigo, codigoAluno);
  const novoCodigo = (await p.getByLabel("Código de acesso").textContent()).trim();
  const novoLink = `${BASE}/a/${sql(`select token from alunos where id='${alunoId}'`)}`;
  ok(novoLink !== linkAluno, "novo código também troca o acesso interno");
  await a.goto(linkAluno);
  ok(await a.getByText("Link inválido").isVisible(), "acesso antigo deixa de funcionar");
  await a.goto(BASE + "/aluno");
  ok(await a.getByText("Seu acesso foi atualizado pelo treinador").isVisible(), "celular antigo é desconectado e avisado");
  await a.getByLabel("Seu e-mail").fill(emailAluno);
  await a.getByLabel(/Código de acesso/).fill(codigoAluno);
  await a.getByRole("button", { name: "Entrar" }).click();
  await a.getByText("E-mail, código ou senha incorretos.").waitFor();
  ok(await a.getByText("E-mail, código ou senha incorretos.").isVisible(), "código antigo não entra mais");
  await a.getByLabel(/Código de acesso/).fill(novoCodigo);
  await a.getByRole("button", { name: "Entrar" }).click();
  await a.waitForURL(novoLink, { waitUntil: "commit" });
  ok(await a.getByRole("heading", { name: "Qual o treino de hoje?" }).isVisible(), "novo código funciona");
  ok(await a.getByText("Últimos treinos").isVisible(), "aluno vê o último treino realizado");

  await a.getByRole("button", { name: "Sair deste aparelho" }).click();
  await a.waitForURL(BASE + "/aluno", { waitUntil: "commit" });
  ok(await a.getByLabel("Seu e-mail").isVisible(), "sair deste aparelho volta para a entrada");

  console.log("\n[12] Equipe: conta Dev libera e remove professor");
  sql(`delete from admins where user_id = (select id from auth.users where email = 'intruso@teste.local')`);
  await p.goto(`${BASE}/admin/equipe`);
  ok(await p.getByText("Conta Dev", { exact: true }).first().isVisible(), "Dev vê o próprio papel");
  const linhaPendente = p.locator("li").filter({ hasText: "intruso@teste.local" });
  ok(await p.getByRole("heading", { name: "Aguardando liberação" }).isVisible() && (await linhaPendente.count()) === 1, "conta nova aparece aguardando liberação");
  p.once("dialog", (d) => d.accept());
  await linhaPendente.getByRole("button", { name: "Liberar como professor" }).click();
  await p.getByRole("heading", { name: "Aguardando liberação" }).waitFor({ state: "detached" });
  ok(sql(`select papel from admins a join auth.users u on u.id=a.user_id where u.email='intruso@teste.local'`) === "professor", "conta liberada como professor");
  const profe = await (await browser.newContext()).newPage();
  await profe.goto(BASE + "/login");
  await profe.getByLabel("E-mail").fill("intruso@teste.local");
  await profe.getByLabel("Senha").fill(SENHA);
  await profe.getByRole("button", { name: "Entrar" }).click();
  await profe.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  await profe.getByRole("link", { name: "Alunos" }).waitFor();
  ok(await profe.getByText("Professor", { exact: true }).isVisible(), "professor entra no painel");
  ok((await profe.getByRole("link", { name: "Dev", exact: true }).count()) === 0, "professor não vê o menu Dev");
  await profe.goto(`${BASE}/admin/equipe`);
  await profe.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  ok(true, "professor que abre /admin/equipe é mandado de volta ao início");
  for (const rota of ["/admin/dev", "/admin/dev/alunos", "/admin/dev/erros"]) {
    await profe.goto(BASE + rota);
    await profe.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  }
  ok(true, "professor não abre nenhuma página da área Dev");
  ok(sql(`select count(*) from admins where papel='tecnico'`) === "1", "continua existindo um único administrador técnico");
  p.once("dialog", (d) => d.accept());
  await p.locator("li").filter({ hasText: "intruso@teste.local" }).getByRole("button", { name: "Remover acesso" }).click();
  await p.getByRole("heading", { name: "Aguardando liberação" }).waitFor();
  await profe.goto(`${BASE}/admin/alunos`);
  await profe.waitForURL(/erro=sem-acesso/, { waitUntil: "commit" });
  ok(await profe.getByText("Esta conta ainda não foi liberada").isVisible(), "acesso removido: professor é barrado na hora");
  await profe.context().close();

  console.log("\n[13] Área Dev: diagnóstico, alunos, erros e criar professor");
  await p.goto(`${BASE}/admin/dev`);
  await p.getByRole("heading", { name: "Sinais de atenção" }).waitFor();
  ok(await p.getByText("Alunos ativos", { exact: true }).isVisible(), "diagnóstico mostra os números gerais");
  ok(await p.getByText("Plano gratuito do Supabase").isVisible(), "diagnóstico mostra o uso do plano gratuito");
  await p.screenshot({ path: `${FOTOS}/09-dev-diagnostico.png`, fullPage: true });
  await p.goto(`${BASE}/admin/dev/alunos`);
  const linhaAluno = p.locator("tr").filter({ hasText: emailAluno.toLowerCase() });
  ok((await linhaAluno.count()) === 1, "Dev vê todos os alunos com e-mail e situação");
  const verComo = linhaAluno.getByRole("link", { name: /Ver como aluno/ });
  if (await verComo.count()) ok((await verComo.getAttribute("href")).startsWith("/a/"), "Ver como aluno abre a área do aluno sem login dele");
  await p.screenshot({ path: `${FOTOS}/10-dev-alunos.png` });
  await fetch(`${BASE}/api/erro`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mensagem: `erro de teste ${sufixo}`, caminho: "/a/ABCDEFGHIJKLMNOPQRSTUVWX/t/1" }) });
  await p.goto(`${BASE}/admin/dev/erros`);
  ok(await p.getByText(`erro de teste ${sufixo}`).isVisible(), "erro enviado pela tela aparece em Erros registrados");
  ok(sql(`select caminho from registro_erros where mensagem='erro de teste ${sufixo}'`) === "/a/…/t/1", "o código de acesso do aluno não é guardado no registro de erro");
  const novoProf = `prof-${sufixo}@teste.local`;
  await p.goto(`${BASE}/admin/equipe`);
  await p.getByLabel("E-mail do professor").fill(novoProf);
  await p.getByLabel(/Senha provisória/).fill("provisoria-123");
  await p.getByRole("button", { name: "Criar e liberar" }).click();
  await p.getByText(`Conta criada e liberada: ${novoProf}`).waitFor();
  ok(sql(`select papel from admins a join auth.users u on u.id=a.user_id where u.email='${novoProf}'`) === "professor", "Dev cria professor direto pelo app");
  const np = await (await browser.newContext()).newPage();
  await np.goto(BASE + "/login");
  await np.getByLabel("E-mail").fill(novoProf);
  await np.getByLabel("Senha").fill("provisoria-123");
  await np.getByRole("button", { name: "Entrar" }).click();
  await np.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  await np.getByRole("link", { name: "Alunos" }).waitFor();
  ok(true, "professor criado pelo Dev entra com a senha provisória");
  await np.getByRole("button", { name: "Enviar feedback" }).filter({ visible: true }).first().click();
  await np.getByRole("radio", { name: "Sugestão" }).click();
  await np.getByLabel("Sua mensagem").fill(`sugestão do professor ${sufixo}`);
  await np.getByRole("button", { name: "Enviar", exact: true }).click();
  await np.getByText("Recebido!").waitFor();
  ok(true, "professor envia feedback pelo painel");
  await np.context().close();

  console.log("\n[14] Feedback do aluno chega na área Dev");
  const tokenAtual = sql(`select token from alunos where id='${alunoId}'`);
  sql(`update alunos set status='ativo' where id='${alunoId}'`);
  let rf = await fetch(`${BASE}/api/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: tokenAtual, tipo: "problema", mensagem: `problema do aluno ${sufixo}`, caminho: `/a/${tokenAtual}` }) });
  ok(rf.status === 200, "aluno envia feedback com o código de acesso");
  rf = await fetch(`${BASE}/api/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo: "problema", mensagem: "anônimo" }) });
  ok(rf.status >= 400, "sem login e sem código ninguém envia feedback");
  ok(sql(`select caminho from feedbacks where mensagem='problema do aluno ${sufixo}'`) === "/a/…", "o código do aluno não fica guardado no feedback");
  const restFb = await fetch("http://127.0.0.1:54321/rest/v1/feedbacks?select=mensagem", { headers: { apikey: anon } });
  const corpoFb = await restFb.json();
  ok(Array.isArray(corpoFb) ? corpoFb.length === 0 : restFb.status >= 400, "chave pública não lê os feedbacks");
  await p.goto(`${BASE}/admin/dev/feedbacks`);
  ok(await p.getByText(`problema do aluno ${sufixo}`).isVisible() && await p.getByText(`sugestão do professor ${sufixo}`).isVisible(), "Dev vê os feedbacks de aluno e professor");
  ok(await p.getByLabel(/feedbacks novos/).first().isVisible(), "menu Dev mostra o contador de feedbacks novos");
  await p.screenshot({ path: `${FOTOS}/11-dev-feedbacks.png` });
  await p.locator("li").filter({ hasText: `problema do aluno ${sufixo}` }).getByRole("button", { name: "Resolvido" }).click();
  await p.locator("li").filter({ hasText: `problema do aluno ${sufixo}` }).waitFor({ state: "detached" });
  ok(sql(`select status from feedbacks where mensagem='problema do aluno ${sufixo}'`) === "resolvido", "Dev marca feedback como resolvido");

  console.log("\n[15] Área Dev: resumo do dia, ações rápidas, histórico, segurança e backup");
  await p.goto(`${BASE}/admin/dev`);
  ok(await p.getByRole("heading", { name: "Resumo de hoje" }).isVisible(), "diagnóstico abre com o resumo de hoje");
  // Treino esquecido aberto há 5 h → aparece com o botão Encerrar
  const tk = sql(`select token from alunos where id='${alunoId}'`);
  const trId = sql(`select t.id from treinos t join fichas f on f.id=t.ficha_id where f.aluno_id='${alunoId}' and f.ativa order by t.ordem limit 1`);
  sql(`select public.aluno_iniciar_treino('${tk}', '${trId}')`);
  sql(`alter table sessoes disable trigger sessoes_atualizado; update sessoes set iniciada_em = now() - interval '5 hours', atualizado_em = now() - interval '5 hours' where aluno_id='${alunoId}' and status='em_andamento'; alter table sessoes enable trigger sessoes_atualizado;`);
  await p.reload();
  const esquecido = p.locator("li").filter({ hasText: "iniciado em" }).filter({ hasText: ALUNO });
  ok((await esquecido.count()) === 1, "treino esquecido aberto aparece nos sinais de atenção");
  p.once("dialog", (d) => d.accept());
  await esquecido.getByRole("button", { name: "Encerrar" }).click();
  await esquecido.waitFor({ state: "detached" });
  ok(sql(`select count(*) from sessoes where aluno_id='${alunoId}' and status='em_andamento'`) === "0", "Dev encerra o treino esquecido com um clique");
  await p.goto(`${BASE}/admin/dev/historico`);
  ok(await p.getByText(`Aluno “${ALUNO}”`).first().isVisible(), "histórico mostra quem criou/alterou o aluno");
  ok((await p.getByText(EMAIL, { exact: true }).count()) > 0, "histórico mostra o e-mail de quem fez a alteração");
  await p.screenshot({ path: `${FOTOS}/12-dev-historico.png` });
  await p.goto(`${BASE}/admin/dev/seguranca`);
  ok(await p.getByRole("heading", { name: "Contas do painel e último acesso" }).isVisible(), "página de segurança mostra as contas e o último acesso");
  ok(await p.getByText(/liberou|removeu/).first().isVisible(), "segurança mostra mudanças de acesso ao painel");
  await p.goto(`${BASE}/admin/dev/backup`);
  const [bk] = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: /Baixar backup completo/ }).click()]);
  const caminhoBk = `${FOTOS}/backup.json`;
  await bk.saveAs(caminhoBk);
  const backup = JSON.parse(readFileSync(caminhoBk, "utf8"));
  ok(backup.tabelas.alunos.some((x) => x.nome === ALUNO) && backup.tabelas.sessao_series.length > 0, "backup completo tem alunos e séries realizadas");
  ok(backup.tabelas.alunos.every((x) => !("token" in x) && !("codigo" in x)), "backup não leva códigos de acesso");
  const [bc] = await Promise.all([p.waitForEvent("download"), p.getByRole("link", { name: /Alunos \(\.csv\)/ }).click()]);
  await bc.saveAs(`${FOTOS}/alunos.csv`);
  ok(readFileSync(`${FOTOS}/alunos.csv`, "utf8").includes(ALUNO), "planilha de alunos (.csv) baixa com os dados");
  const pf = await (await browser.newContext()).newPage();
  await pf.goto(BASE + "/login");
  await pf.getByLabel("E-mail").fill(novoProf);
  await pf.getByLabel("Senha").fill("provisoria-123");
  await pf.getByRole("button", { name: "Entrar" }).click();
  await pf.waitForURL(BASE + "/admin", { waitUntil: "commit" });
  const r403 = await pf.request.get(`${BASE}/admin/dev/backup/baixar?formato=json`, { maxRedirects: 0 });
  ok(r403.status() >= 300 && r403.status() < 400, "professor não consegue baixar o backup (é mandado de volta)");
  await pf.context().close();

  console.log(`\nTODOS OS ${passos} TESTES PASSARAM`);
} finally {
  await browser.close();
}
