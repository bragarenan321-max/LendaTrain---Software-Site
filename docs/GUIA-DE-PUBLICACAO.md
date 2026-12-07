# Guia de publicação da LENDATRAIN (passo a passo, sem programação)

Você vai criar duas contas gratuitas: **Supabase** (onde ficam os dados) e **Cloudflare** (onde o site fica no ar).
Tempo estimado: 30 a 40 minutos. Nenhum cartão de crédito é necessário nesta fase.

> **Regra de ouro:** existe uma chave chamada **secret** (começa com `sb_secret_`) e a **senha do banco**.
> Elas nunca devem ser enviadas por chat, e-mail ou WhatsApp, nem para mim. O site não precisa delas.
> Os únicos dois valores que o site usa são **públicos** e podem ser compartilhados sem risco.

---

## Parte 1 — Supabase (banco de dados)

### 1.1 Criar a conta e o projeto
1. Acesse **supabase.com** e clique em **Start your project**. Entre com sua conta do **GitHub**.
2. Clique em **New project**.
3. Preencha:
   - **Name:** `lendatrain`
   - **Database Password:** clique em **Generate a password** e guarde num lugar seguro (gerenciador de senhas).
   - **Region:** **South America (São Paulo)** — importante para o site ficar rápido no Brasil.
   - **Plan:** Free.
4. Clique em **Create new project** e espere 1 a 2 minutos.

### 1.2 Criar as tabelas (estrutura do banco)
Se você conectou o **Supabase** ao Claude, eu faço esta parte por você. Caso contrário:
1. No menu da esquerda, abra **SQL Editor** e clique em **New query**.
2. Abra no GitHub o arquivo `supabase/migrations/20261207000000_estrutura_inicial.sql`, clique no ícone
   **Copy raw file**, cole no editor e clique em **Run**. Deve aparecer *Success*.
3. Repita com o arquivo `supabase/migrations/20261207000100_funcoes.sql`.

### 1.3 Bloquear cadastros públicos
1. Menu **Authentication** → **Sign In / Providers**.
2. Desligue **Allow new users to sign up** e salve.

### 1.4 Criar o seu login de profissional
> Faça isso **depois** do passo 1.2: o primeiro usuário criado vira o administrador.
1. Menu **Authentication** → **Users** → **Add user** → **Create new user**.
2. Informe seu e-mail e uma senha forte. Marque **Auto Confirm User**. Clique em **Create user**.

### 1.5 Copiar os dois valores públicos
1. Clique no botão **Connect** no topo da página do projeto (ou **Project Settings → API Keys**).
2. Copie:
   - **Project URL** (algo como `https://abcdefgh.supabase.co`)
   - **Publishable key** (começa com `sb_publishable_`)
3. Esses dois podem ser colados no chat com o Claude sem problema. **Não copie a secret key.**

---

## Parte 2 — Cloudflare (colocar o site no ar)

1. Acesse **dash.cloudflare.com** e crie uma conta gratuita (confirme o e-mail).
2. No menu, abra **Workers & Pages** (em *Compute*) → **Create** → **Import a repository**.
3. Conecte o GitHub e escolha o repositório **LendaTrain---Software-Site**.
4. Configure:
   - **Project name:** `lendatrain`
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - Em **Advanced settings → Build variables**, adicione:
     - `NEXT_PUBLIC_SUPABASE_URL` = o Project URL do passo 1.5
     - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = a Publishable key do passo 1.5
5. Clique em **Create and deploy** e aguarde (3 a 5 minutos).
6. Ao final, aparece o endereço do site, algo como `https://lendatrain.SEU-USUARIO.workers.dev`.

A partir daí, toda atualização aprovada no GitHub (branch principal) é publicada automaticamente.

---

## Parte 3 — Primeiro uso

1. Abra `https://…workers.dev/login` e entre com o e-mail e a senha do passo 1.4.
2. Em **Configurações**, preencha seu nome e seu WhatsApp.
3. Em **Biblioteca de exercícios**, cadastre alguns exercícios (imagem e/ou link do YouTube não listado).
4. Em **Alunos → Novo aluno**, cadastre um aluno de teste, monte um treino e clique em **Ver como aluno**.
5. No celular (4G, fora do Wi-Fi), abra o link do aluno, preencha séries, finalize e envie o PDF.

## Quando liberar para os alunos reais

Conforme decidido, mudar o Supabase para o plano **Pro** (cerca de US$ 25/mês): backup diário e projeto que
nunca pausa. No Supabase: **Organization settings → Billing → Change plan**. O projeto já estará em São Paulo.

## Ajuda rápida

| Problema | O que fazer |
| --- | --- |
| "Este usuário não tem acesso ao painel" | O usuário foi criado antes das tabelas. Me avise que eu corrijo com um comando. |
| Aluno diz "Link inválido" | Copie de novo o link na página do aluno (talvez tenha sido gerado um novo). |
| Aluno diz "Acesso pausado" | O aluno está suspenso: reative na página do aluno. |
| Vídeo não carrega | Prefira link do YouTube não listado; arquivos enviados têm limite de 50 MB. |
