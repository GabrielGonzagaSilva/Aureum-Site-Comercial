# Arquitetura do site comercial da Aureum

## Estrutura vigente desde 17/12/2026 (novo design)

- `site/render.mjs`: gera as 76 páginas (início, 9 destinos e 5 serviços em PT, EN, ES, FR e DE, mais `privacidade.html`) a partir dos módulos de conteúdo. Não há páginas HTML editadas à mão em `public/`.
- `site/content/<idioma>.mjs`: todo o texto do site por idioma, com a mesma estrutura em todos. `*texto*` vira destaque em itálico e `\n` vira quebra de linha só em telas largas. `tests/site.test.mjs` falha se um idioma tiver chaves ou listas diferentes do português.
- `site/content/privacy-sections.html`: texto aprovado do aviso de privacidade (versão 2026-11-25-v1), publicado sem alterações dentro do novo layout. Mudanças de conteúdo exigem nova aprovação e nova versão em `api/leads.mjs`.
- `site/icons.mjs`: ícones exportados do Figma, com cor `currentColor`.
- `public/assets/css/aureum-site.css` e `public/assets/js/aureum-site.js`: único sistema visual e único script de comportamento (cabeçalho, menus, painel de WhatsApp, prévia de serviços, destinos no celular).
- `scripts/lead-forms.mjs` + `public/assets/js/aureum-lead-form.js`: inalterados no contrato com `/api/leads`; o build adiciona código de país, honeypot e consentimento localizado aos formulários gerados.
- `scripts/search-metadata.mjs`, `scripts/content-security.mjs` e `scripts/verify.mjs`: canônicos e sitemap, CSP com hashes e verificação final do `dist/` (rotas, idiomas, formulários, referências e scripts).
- `media/hero-tower-bridge/`, `api/`, `server/` e `vercel.json`: sem mudanças.

Fonte do design: Figma "AUREUM INSTAGRAM" › Site / páginas atualizadas / GPT.

## Estrutura anterior (11/11/2026 a 16/12/2026)

- `public/`: fonte estática oficial recuperada, com 51 páginas em cinco idiomas, fotos, fontes e identidade vetorial.
- `media/hero-tower-bridge/`: partes binárias e manifesto do vídeo original; o build recompõe o MP4 e verifica o SHA-256, sem baixar nenhum deployment.
- `api/chat.mjs`: entrada pública em pausa, com `GET` e `POST` respondendo `503` antes do processamento. `server/chat-core.mjs` contém o núcleo do assistente para revisão antes de uma futura reativação.
- `build.mjs`: validação de integridade, sintaxe e rotas; saída em `dist/`; metadados verificáveis em `release.json`.
- `vercel.json`: configuração de build e cache; integração Git no projeto existente, com `main` em Production e outras branches em Preview.
- `archive/github-20261106/`: arquivos anteriores do GitHub, preservados como histórico e excluídos da saída pública.
- `docs/recovery/`: proveniência e hashes da recuperação. Nenhum script de recuperação é executado no fluxo normal de publicação.

O build de produção também executa os testes da API. As credenciais permanecem na Vercel e não fazem parte do repositório. As seções abaixo registram a arquitetura anterior; os caminhos ativos são os listados acima.

## Objetivo

Manter o site comercial completamente separado do Hub interno e permitir expansão para novos destinos com baixo custo de manutenção.

## Princípios

1. **Home única e editorial**: concentra posicionamento, método, atuação, confiança, FAQ e contato.
2. **Subpáginas por destino**: cada país possui URL própria em `paises/<slug>.html`.
3. **Design centralizado**: toda regra visual está em `assets/css/styles.css`.
4. **Comportamento centralizado**: menu, animações, FAQ, formulário e configuração social ficam em `assets/js/`.
5. **Conteúdo público apenas**: nenhuma informação do Hub interno, inteligência competitiva, precificação estratégica, dashboards ou processo operacional deve ser exposta.
6. **Progressive enhancement**: navegação e conteúdo permanecem legíveis sem depender de frameworks.

## Responsividade

Breakpoints principais: 1180px, 1050px, 900px, 760px, 560px, 430px e 360px. Há também ajuste para telas acima de 1700px.

A escala de espaçamento utiliza `clamp()` e tokens (`--pad`, `--section`, `--flow-*`) para reduzir saltos bruscos entre tamanhos. Títulos usam `text-wrap: balance` e parágrafos `text-wrap: pretty` para diminuir quebras tipográficas ruins.

## Redes sociais

Os canais oficiais ficam em `assets/js/config.js`. Enquanto uma URL estiver vazia, o canal aparece desabilitado e não gera link falso.

## Header e navegação compartilhados

- `scripts/shared-header.mjs` aplica um único componente de header e navegação mobile durante o build. As páginas iniciais de cada idioma fornecem as strings localizadas aprovadas; o build normaliza as 50 páginas com header sem reescrever o conteúdo principal.
- Em páginas de destino, o componente adapta somente os destinos dos links: logo e âncoras de seção retornam à home do mesmo idioma, e o seletor de idioma mantém o destino atual.
- O CSS responsivo global fica em `public/aureum-enhancements.css`; não criar correções isoladas por página.
- Logos no site: `assets/brand/aureum-logo.svg` (símbolo `#aureum-reduzida`, cor por `currentColor`) é usado via `<svg><use>` no cabeçalho (branco), no menu do celular (preto) e no rodapé (bege); a marca animada da capa é embutida no HTML a partir de `aureum-motion-branco.svg`, com ids, classes e animações renomeados. Os demais SVGs em `assets/brand/` são os originais da marca e não são referenciados pelas páginas.
- Ícones: `favicon-aureum.svg` (abas), `/favicon.ico` (16/32/48 px) e `/apple-touch-icon.png` (180 px).
- Faixas: navegação completa a partir de 1201px; header compacto entre 761px e 1200px; menu mobile até 760px. A navegação centralizada do hero inicial da home é preservada antes da revelação do header.
- `scripts/verify.mjs` valida um header, um menu mobile, um par de variantes de logo e os links localizados em todas as 50 páginas. `public/privacidade.html` permanece como página independente sem header.

## Localização editorial e conteúdo multilíngue

- As correções de linguagem e localização ficam centralizadas em `scripts/localized-copy.mjs`, em vez de serem replicadas manualmente nas 50 páginas públicas.
- O build aplica essa camada à saída `dist/` antes de gerar os headers compartilhados. Assim, os textos usados como template de navegação também chegam localizados à etapa de normalização.
- A localidade é identificada pela rota (PT, EN, ES, FR ou DE). Os atributos `data-intent` e `data-subject` que alimentam as mensagens de contato também são traduzidos para manter a coerência do idioma.
- `tests/localized-copy.test.mjs` verifica a cobertura das 50 páginas, a preservação dos campos de intenção e as correções de conteúdo e acessibilidade.
- Alterações de conteúdo migratório, privacidade, elegibilidade, requisitos, prazos, preços ou escopo de serviços exigem fonte oficial e validação da responsável técnica; a revisão linguística não substitui essa aprovação.

## Botões e cards compartilhados

- `public/aureum-enhancements.css` concentra os ajustes globais de botões e cards de destino, aplicados às 50 páginas com header nos cinco idiomas.
- O CTA do header em estado sólido recebe um override explícito para manter o raio de pílula apesar da regra legada de 8px; botões editoriais e de ação usam o mesmo raio. Controles de menu icon-only permanecem circulares sem alteração de dimensão.
- Os títulos de cards fotográficos são explicitamente brancos em `.dc__title` e `.dcard-body h3`, evitando que a regra genérica de títulos das seções aplique a cor escura sobre fotografias.
- Os hovers existentes, a animação das setas e o movimento das fotografias são preservados. O estado pressionado usa deslocamento discreto; foco visível e `prefers-reduced-motion` continuam respeitados.
- As correções são exclusivamente de CSS: fotos, links, textos, estrutura e destinos não são reescritos.


## Hierarquia editorial, responsividade e espaçamento (Sprint 3)

- Os cabeçalhos das seções editoriais (.page-header) usam uma única coluna em todos os tamanhos de tela: identificação e título primeiro; descrição logo abaixo, antes do divisor e do conteúdo.
- Alturas fixas e mínimas dos cabeçalhos e títulos são removidas na camada compartilhada, evitando espaços vazios quando o texto traduzido ocupa mais linhas.
- As quebras editoriais aprovadas nos títulos são mantidas no desktop; até 1023 px, os <br> dos títulos deixam de forçar a composição e o navegador distribui o texto naturalmente. Os parágrafos de descrição não usam quebras manuais.
- O texto explicativo de Destinos permanece em um único parágrafo, com largura máxima de 74ch e quebra tipográfica natural (text-wrap: pretty).
- O espaçamento das páginas editoriais usa tokens fluidos com clamp() para cabeçalho, conteúdo e padding, com ajustes próprios para tablet e mobile.
- As regras ficam em public/aureum-enhancements.css, carregada depois dos estilos específicos das páginas. A correção alcança as 50 páginas com header e os cinco idiomas sem duplicar CSS por rota.
- A verificação de build valida a ordem da folha compartilhada, a estrutura dos cinco cabeçalhos editoriais, a ausência de quebras manuais nas descrições e a presença das regras responsivas.
