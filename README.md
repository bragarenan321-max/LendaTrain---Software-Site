# LENDATRAIN — Plataforma de prescrição e acompanhamento de treinos

Duas áreas num único site:

- **Painel do profissional** (`/admin`, com login): alunos, link exclusivo de cada aluno, fichas, treinos,
  biblioteca de exercícios com imagem/vídeo, séries com nomes livres, histórico e PDFs.
- **Área do aluno** (`/a/<código>`, sem login): "Qual o treino de hoje?", ficha com mídia, anotação de
  carga / repetições / PSE por série com salvamento automático (inclusive sem internet), finalização,
  relatório PDF e envio pelo WhatsApp.

Guia de publicação passo a passo (para quem não é desenvolvedor): [docs/GUIA-DE-PUBLICACAO.md](docs/GUIA-DE-PUBLICACAO.md).

## Tecnologia

| Parte | Escolha |
| --- | --- |
| Site | Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4 |
| Banco, login e arquivos | Supabase (PostgreSQL com RLS, Auth, Storage) |
| PDF | `@react-pdf/renderer`, gerado no próprio aparelho (carregado só na hora) |
| Hospedagem | Cloudflare Workers via OpenNext (`wrangler.jsonc`) |

### Decisões de projeto

- **Nenhuma chave secreta no site.** O site só usa a URL e a chave pública (*publishable*) do Supabase.
  - Profissional: login do Supabase Auth; as regras RLS só liberam dados para quem está na tabela `admins`.
    O **primeiro usuário** criado no Supabase vira administrador automaticamente; os seguintes não.
  - Aluno: não acessa tabelas. O servidor chama funções `aluno_*` (SECURITY DEFINER) que exigem o código
    secreto do link (24 caracteres aleatórios, ~142 bits) e só devolvem/gravam dados daquele aluno.
- **Histórico imutável:** ao abrir um treino, o banco copia exercícios e séries para `sessao_exercicios` e
  `sessao_series`. Editar a ficha depois não altera sessões já registradas; o PDF é refeito a partir dessa cópia.
- **Mídia:** imagens são reduzidas e convertidas para WebP no navegador antes do envio. O bucket `midia`
  tem leitura pública (entrega via CDN, nomes aleatórios) e contém apenas demonstrações de exercícios e capas,
  nenhum dado pessoal de aluno. Vídeos longos: link do YouTube "não listado" (carregado só ao tocar).
- **Salvamento automático:** fila no navegador com envio em lote (`/api/aluno`), cópia no `localStorage`
  enquanto não confirma, reenvio automático quando a internet volta.
- **Cache Components desligado** (`next.config.ts`): o OpenNext para Cloudflare ainda não garante esse modo.
  Também não há `proxy.ts` (middleware Node não é suportado no Workers); a renovação do login é feita pelo
  componente `ManterSessao` e pela rota `/auth/renovar`.

## Rodar localmente

Requisitos: Node 22+, Docker.

```bash
npm install
npx supabase start            # sobe banco, Auth e Storage locais e aplica supabase/migrations
cp .env.example .env.local    # preencha com API_URL e PUBLISHABLE_KEY mostrados pelo comando acima
npm run dev                   # http://localhost:3000
```

Crie o usuário do profissional no Auth local (o primeiro vira administrador), por exemplo pelo Studio
(`npx supabase start` sem `-x studio`) ou pela API de administração do Auth.

## Testes

`testes/e2e.mjs` percorre o sistema inteiro num navegador real (Playwright) contra o Supabase local:
login, biblioteca com upload de imagem e vídeo, cadastro de aluno, fichas, treinos, séries personalizadas,
área do aluno em iPhone emulado, salvamento automático, queda de internet, finalização, PDF (conteúdo
conferido com `pdftotext`), WhatsApp, histórico preservado e proteção de dados.

```bash
npm run build && npm start                    # ou: npm run cf:preview (runtime do Cloudflare, porta 8787)
FOTOS=/tmp/fotos npm run teste:e2e   # capturas de tela e PDFs vão para FOTOS
```

Também: `npm run typecheck`, `npm run lint`, `npm run db:tipos` (regenera os tipos do banco).

## Publicar

- Banco: aplique `supabase/migrations/*.sql` no projeto Supabase (SQL Editor ou `supabase db push`).
- Site: `npm run cf:deploy` (exige login no Wrangler) ou conecte o repositório no painel da Cloudflare
  (Workers Builds) com o comando de build `npx opennextjs-cloudflare build` e de deploy
  `npx opennextjs-cloudflare deploy`, e as variáveis `NEXT_PUBLIC_SUPABASE_URL` e
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` definidas como variáveis de **build**.
