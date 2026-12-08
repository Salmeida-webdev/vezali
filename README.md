# Vezali

Agenda profissional para clientes, profissionais e gestão. O repositório contém a interface estática e a API executada em Cloudflare Workers com persistência no D1 `vezali-prod`.

## Tecnologias

- Next.js com exportação estática para a Netlify (`out/`)
- Cloudflare Worker `vezali-api`
- Cloudflare D1 `vezali-prod`
- Imagens WebP e marca/ícones em PNG transparente

## Desenvolvimento

Requer Node.js 22 ou superior.

```bash
npm ci
npm run lint
npm run build
npm run preview
```

`npm run build` também gera `out/_headers`. A política de segurança permite apenas os scripts inline do HTML exportado, por hash; estilos inline continuam habilitados para os componentes da interface.

Para testar a aplicação localmente, aplique as migrações no D1 local, inicie `npm run dev:api` em um terminal e `npm run preview` em outro. O preview encaminha `/api/*` para o Worker local em `127.0.0.1:8787`.

## Cloudflare

O arquivo `wrangler.api.jsonc` configura o Worker e o binding `DB` para `vezali-prod`. As migrações versionadas estão em `drizzle/`.

```bash
npx wrangler d1 migrations apply vezali-prod --remote --config wrangler.api.jsonc
npm run deploy:api
```

O endpoint `/api/health` confirma que o Worker consegue consultar o banco. A API é pública porque a aplicação é uma demonstração interativa; os perfis e dados iniciais são ilustrativos. Não use dados pessoais ou clínicos reais.

## Netlify

O `netlify.toml` publica o diretório `out/` e encaminha `/api/*` para o Worker mantendo a origem do site. O deploy de produção é feito a partir da branch `main` do GitHub; mudanças enviadas para essa branch iniciam novos deploys.

O projeto deve ser conectado ao repositório GitHub `vezali`, com o comando `npm run build` e diretório de publicação `out`. Não salve credenciais ou chaves no repositório; a conexão da Netlify à Cloudflare é feita pela rota pública do Worker e pelo D1 vinculado no lado da Cloudflare.
