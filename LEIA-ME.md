# Advogado Criminalista — site padrão

Landing page de uma página para escritório de advocacia criminal.
Estático puro: HTML + CSS + JS, sem build, sem framework, sem backend.

> **Todos os dados são fictícios.** Nome, OAB, telefone, e-mail e endereço são
> de demonstração e precisam ser trocados antes de publicar para um cliente real.
> Ver a seção **Trocar por um cliente real** abaixo.

---

## Arquivos

```
advogado-criminalista/
├── index.html                  a home inteira
├── publicacoes.html            lista de todas as publicações, com filtro
├── publicacao.html             lê uma publicação (?p=slug)
├── css/style.css               design system + todas as seções
├── js/main.js                  scroll, holofote, parallax, menu, FAQ, formulário
├── js/publicacoes.js           busca os textos no servidor (as 3 telas)
├── js/cenas.js                 as três cenas 3D (módulo ES)
├── models/estatua-justica.glb  a estátua (1,3 MB, carregada sob demanda)
├── vendor/three.module.min.js  Three.js r180
├── vendor/three.core.min.js    (o módulo acima importa este — não apagar)
├── vendor/GLTFLoader.js        carrega o .glb
├── vendor/BufferGeometryUtils.js  (o GLTFLoader importa uma função daqui)
├── images/                     fotos e textura
└── favicon.svg
```

## As cinco seções

| § | Seção | O que tem |
|---|---|---|
| — | `.hero` | martelo 3D, título, botões |
| 01 / 02 | `.justica` | estátua no centro; escritório à esquerda, áreas de atuação à direita |
| 03 | `.advogado` | faixa escura, retrato e credenciais sobre a malha de luz |
| 04 | `.publicacoes` | as 3 últimas, puxadas do servidor → `publicacoes.html` |
| 05 | `.plantao` | telefone, endereço e formulário → WhatsApp |
| 06 | `.perguntas` | as seis dúvidas, fechando a página dentro do escuro |

A alternância de fundo é o que dá o ritmo: escuro (hero) → claro (justiça) →
escuro (advogado) → claro (publicações) → **escuro até o fim** (contato,
perguntas, rodapé). O `.perguntas` é escuro justamente para não abrir uma
sexta virada de cor a três telas do fim.

A `.justica` é uma seção de **265vh** com um painel `position:sticky` dentro:
a estátua fica parada no meio da tela enquanto as duas colunas de texto passam,
e o scroll gira a peça. Abaixo de 1240px o painel deixa de ser preso e vira
estátua em cima, dois blocos embaixo.

## Rodar localmente

`js/cenas.js` é um **módulo ES**, então precisa de um servidor HTTP —
abrir o `index.html` com duplo clique (`file://`) faz o 3D não carregar.

```bash
cd advogado-criminalista
python -m http.server 4173
# abrir http://localhost:4173
```

(Porta 3000 costuma estar ocupada pelo Next.js nesta máquina — usar 4000+.)

## Publicar

É site estático: sobe direto no GitHub Pages, Netlify ou Hostinger. **Não
gasta vaga de aplicação** — as publicações vêm de um servidor que é
compartilhado entre os clientes (ver "As publicações", abaixo).
Todos os caminhos são **relativos**, então funciona tanto na raiz de um
domínio quanto numa subpasta (`usuario.github.io/repo/`). Não há build.

- **GitHub Pages** — já configurado, publica da branch `main`, pasta raiz.
  O `.nojekyll` impede o Jekyll de engolir pastas.
- **Hostinger** — arrastar o conteúdo da pasta para `public_html/`. É só isso;
  não precisa de Node, PHP nem banco.

Sai para a rede o Google Fonts no `<head>` e o servidor de publicações. O
resto (inclusive o Three.js e a estátua) é servido da própria pasta.

O `.glb` da estátua tem 1,3 MB e **só é baixado quando a seção se aproxima**
(`IntersectionObserver` com `rootMargin: 900px`), então não disputa banda com
o hero. Quem abre a página e não rola nunca paga por ele.

---

## Trocar por um cliente real

### 1. Texto e dados — `index.html`

| O que trocar | Onde aparece |
|---|---|
| `Azevedo Lima` / `Advocacia Criminal` | topo, rodapé, hero, `<title>`, meta description |
| `Rafael Azevedo Lima` | seção § 03 |
| `OAB/MS 12.480` | rodapé do hero, § 03, rodapé |
| `(67) 99999-0000` | hero, § 05, `href="tel:+55..."` |
| `5567999990000` | **3 lugares**: hero, botão flutuante e `NUMERO` em `js/main.js` |
| `contato@azevedolima.adv.br` | § 05 |
| Endereço e expediente | § 05, bloco `.plantao__meta` |
| Áreas de atuação | § 02, lista `.areas` (coluna direita da estátua) |
| Perguntas frequentes | § 06, blocos `<details class="faq__item">` |
| Servidor e slug das publicações | `CONFIG` no topo de `js/publicacoes.js` |

O número do WhatsApp aparece em **três** lugares. O do `js/main.js`
(`var NUMERO = '5567999990000'`) é o que o formulário usa para montar a mensagem.

### 2. Fotos — `images/`

Trocar mantendo os mesmos nomes de arquivo, ou atualizar o `src` e os
atributos `width`/`height` no HTML (eles evitam o "pulo" de layout ao carregar).

| Arquivo | Uso | Proporção esperada |
|---|---|---|
| `advogado-retrato.jpg` | retrato principal, § 03 | retrato 2:3, figura inteira |
| `textura-marmore.jpg` | textura sutil do fundo escuro | paisagem |
| `biblioteca.jpg`, `advogado-escritorio.jpg`, `advogado-documento.jpg` | reserva, não usadas hoje | — |

O retrato leva uma máscara que apaga a base dele na cor da seção. Foto com
fundo claro ou recorte na altura do joelho quebra o efeito — usar figura
inteira sobre fundo escuro.

As fotos atuais vieram do Pexels (licença livre, sem atribuição obrigatória).

### 3. Cores e tipografia — `css/style.css`

Tudo mora no `:root` do topo do arquivo:

```css
--ink:    #0A0806;   /* preto quente do hero, do advogado e do rodapé */
--gold:   #C9A75C;   /* o único acento do site */
--gesso:  #F4F5F2;   /* branco mineral do miolo claro */
--bronze: #7A5B1E;   /* ouro escurecido, para texto pequeno no claro */
```

> O ouro claro (`--gold`) **não tem contraste suficiente** para texto pequeno
> sobre o fundo claro. Por isso existe `--acento`, que o JS interpola de
> `--gold` para `--bronze` junto com a virada da página. Rótulo pequeno usa
> `--acento`, nunca `--gold` cru.

Fontes: **Bodoni Moda** (títulos) e **Archivo** (texto e rótulos), via Google Fonts
no `<head>`. Trocar as duas de uma vez — a página inteira referencia só essas duas.

> **Nunca travar o eixo `opsz` da Bodoni.** Ela é variável em `opsz 6..96`, e
> os desenhos das duas pontas não são o mesmo desenho em outro corpo: em
> `opsz 96` o fio fino é o mais fino que a família tem, porque foi feito pra
> ser lido a 100px; em `opsz 12` ele é engrossado de propósito.
>
> O CSS travava `font-variation-settings:"opsz" 96` (e 88, 60, 40, 26, 22…)
> em cada título. No desktop funcionava por coincidência — o hero mede mesmo
> ~100px lá. No celular o hero cai pra 43px, o H2 pra 33px e a pergunta da FAQ
> pra 16px, mas o desenho continuava sendo o de display: fio de meio pixel,
> que o telefone não pinta. **Os títulos sumiam.**
>
> Hoje o `html` declara `font-optical-sizing:auto` e a página inteira herda.
> Declarar `"opsz"` em `font-variation-settings` em qualquer regra desliga
> isso naquele elemento — é propriedade de baixo nível e ela ganha. Se
> precisar de outro eixo (a Archivo usa `"wdth"`), declare **só** esse.
>
> O `opsz` automático resolve a maior parte, mas ele escolhe o *desenho*, não
> o peso. O que renderiza abaixo de ~22px também subiu pra **600**
> (`.marca__nome`, `.faq__item summary`, `.area__nome`, `.pilar h3`,
> `.formulario__titulo`), e o que ficava em 400 subiu pra 500 só até 760px
> (`.citacao p`, `.menu-movel a`). Nessa faixa, o peso é o que decide se lê
> ou adivinha.

---

## As publicações

É a única parte do site que não está nesta pasta. O escritório escreve os
textos no painel do **Velo Publica** (`codigos/sites-trampo/velo-publica`), e
as três telas daqui buscam o resultado por HTTP quando carregam.

```
  index.html § 04     as 3 últimas, em lista
  publicacoes.html    todas, com filtro por categoria
  publicacao.html     uma, por ?p=slug
```

Tudo isso mora em **`js/publicacoes.js`**, e trocar de cliente é mexer em duas
linhas no topo dele:

```js
var CONFIG = {
  api:  'https://publica.velo.app.br',   // onde o servidor está
  site: 'azevedo-lima'                   // o slug deste cliente lá dentro
};
```

Aberto em `localhost`, o próprio arquivo troca a `api` por
`http://localhost:4100`. Dá pra testar com o servidor rodando na máquina sem
editar nada — e sem o risco de subir pro ar apontando pra sua casa.

**Se o servidor não responder, a página continua de pé.** A lista é
substituída por uma frase em português e mais nada quebra: o hero, a estátua,
o formulário e as perguntas não dependem de rede. Isso é regra, não acaso —
todo caminho de erro em `publicacoes.js` termina numa frase, nunca num throw.

### O texto vira HTML aqui

O servidor guarda o corpo como texto puro com uma marcação mínima (`##`,
`**negrito**`, `> citação`, `- lista`, `[link](url)`). Quem transforma isso em
HTML é `corpoParaHTML()`, em `js/publicacoes.js`.

> **O texto é escapado ANTES de qualquer regra rodar.** Um `<script>` digitado
> no painel sai como texto na tela. "Veio de alguém autenticado" nunca é
> motivo para injetar HTML cru — a conta do cliente pode ser a que vazou.

O painel do Velo Publica tem o **mesmo** interpretador, em
`public/js/comum.js`, para mostrar a prévia. Mexeu num, mexa no outro, senão a
prévia passa a mentir para quem está escrevendo.

### Sobre "casos vencidos"

O Provimento 205/2021 do CFOAB proíbe divulgar resultado e usar caso de
cliente como propaganda — é a mesma regra que moldou o resto do texto do site.
Por isso a categoria não é "casos ganhos": é **decisão comentada**, análise de
tese e de jurisprudência, sem nome, sem número de processo, sem placar. As
categorias são configuráveis por cliente no painel; ao criar novas, manter a
régua.

## Como as ideias do site funcionam

### A transição escuro → claro

Não existe seção com fundo branco: a **página inteira** tem uma cor só, pintada
por JS a cada quadro em `js/main.js` (`pintar()`), interpolando de `#0A0806`
para `#F4F5F2` conforme a seção `.justica` sobe na tela.

O progresso (0 a 1) fica em `window.__luz`, e as cenas 3D leem essa variável para
acender a iluminação junto com a página. Para mexer no ponto da virada:
`calcularProgresso()`, a constante `0.85`.

As seções `.advogado`, `.plantao` e `.rodape` têm fundo próprio e opaco — voltam
ao escuro sem brigar com a interpolação. Como o topo é fixo e transparente, ele
ganha a classe `sobre-escuro` quando passa por cima de uma dessas faixas
(`ajustarTopo()`); sem isso o menu vira uma barra branca no meio do escuro.

### O parallax entre o hero e a estátua

Qualquer elemento com `data-parallax="k"` recebe
`translate3d(0, scrollY * k, 0)` enquanto o hero está em cena. Valor negativo
sobe mais rápido que a página (texto do hero, `-0.22`), positivo fica para trás
(o martelo, `+0.14`). Passando de 1,35 tela o transform é limpo, para não custar
nada no resto da página.

### As três cenas 3D — `js/cenas.js`

O martelo e a aura são **modelados em código**; a estátua vem de um `.glb`
(ver abaixo). O ambiente de reflexo (o "estúdio" que dá brilho ao metal) é um
`<canvas>` 2D desenhado na hora e convertido em mapa equiretangular.

- **`cenaMartelo()`** — martelo deitado, cabeça à esquerda, com capitéis
  moldurados, faixas de contas, filetes, virola e pomo em ouro. A luz âmbar
  atrás dele **acompanha o cursor pela tela inteira** (`window.__ponteiro`,
  normalizado pelo hero e não pela peça). O clarão largo é CSS (`.hero__luz`);
  o `<canvas>` leva máscara radial para a borda não virar um retângulo.
- **`cenaJustica()`** — esta **não** é modelada em código: carrega
  `models/estatua-justica.glb`. Ela **gira conforme o scroll**: para um lado
  descendo, para o outro subindo. O giro sai da *posição* do scroll, não da
  direção, então voltar a página desfaz o giro pelo mesmo caminho. A âncora
  (`medirAncora()`) deixa a peça no ângulo de repouso quando a seção está no
  meio da tela. O fadeout da base é `mask-image` no `<canvas>`.
- **`cenaAura()`** — plano único com shader próprio, atrás do retrato do
  advogado: três camadas de onda em velocidades diferentes, filamentos de ouro
  e grão para não fazer faixa em tela de 8 bits.

Ambas param de desenhar quando saem da tela (`IntersectionObserver`), e
`prefers-reduced-motion` desliga flutuação, giro e parallax.

### A estátua: modelo pronto, não geometria em código

Duas tentativas de esculpir a figura em código (primeiro empilhando esferas,
depois tecendo um casco contínuo a partir de anéis) não passaram no olho do
cliente. Corpo humano com pano é justamente o caso em que primitiva não chega
perto — foi trocada por um modelo de verdade.

**Crédito:** *Estátua da Justiça*, de **Lukas Mendonzza**, publicada no
[3D Warehouse](https://3dwarehouse.sketchup.com/model/c57de797-7e8a-4cd7-9951-e8e05a9d046e)
em 2020, sob a licença geral do 3D Warehouse.

O arquivo original tem 3,75 MB e 110 malhas separadas. Foi processado antes de
entrar no repo (achatado num único mesh, vértices soldados, UV e texturas
descartadas porque o site pinta a peça de bronze): **1,3 MB e 1 chamada de
desenho**. As normais foram descartadas junto e são recalculadas no
carregamento (`computeVertexNormals`) — numa peça orgânica a diferença não
aparece, e economiza 1,8 MB.

> Ao procurar modelo no 3D Warehouse, **conferir se é 3D mesmo**: muita coisa
> lá é foto recortada num plano. O sinal está na caixa delimitadora — se uma
> das dimensões é ~0, é recorte e some de perfil.

---

## Cuidados

- **Publicidade da OAB.** O texto foi escrito dentro do Provimento nº 205/2021
  do CFOAB: sem promessa de resultado, sem depoimento de cliente, sem número de
  causas ganhas. O aviso no rodapé faz parte disso. Ao trocar o texto, manter a
  regra — é o que separa este site de um "site de advogado" que dá problema.
- **O cabo do martelo sai do MEIO da cabeça, em ângulo reto.** Parece óbvio,
  mas é fácil errar: modelando a cabeça no torno (eixo Y) e o cabo no mesmo
  eixo, os dois saem colineares e a peça vira marreta de brinquedo. A cabeça é
  deitada em Z (`cabeca.rotation.x`) e o cabo mandado para X
  (`cabo.rotation.z`).
- **`Math.pow(1 - t, n)` com `t` vindo de divisão.** Se `t` passa de 1 por erro
  de ponto flutuante, a base fica negativa e `Math.pow` devolve **NaN** — um anel
  inteiro da malha vira NaN, suja o depth buffer e some com peças inteiras, sem
  erro no console além de um aviso de `computeBoundingSphere`. Todo `t` que
  alimenta `Math.pow` aqui passa por `Math.max(0, Math.min(1, …))`.
- **`hidden` + `display`.** O CSS tem `[hidden]{display:none !important}` logo no
  topo. Sem isso, `hidden` não segura elementos com `display:flex`/`grid`
  (menu móvel e mensagens de erro).
- **Nada de `clip-path` para revelar elemento.** Quebra o `IntersectionObserver`
  que dispara as animações de entrada. Usar `opacity`/`transform` ou
  `mask-image`, como está.
- **Dentro de um `<a>`, só `<span>`.** A linha da publicação é montada em JS e
  chegou a usar `<p class="pub__meta">` lá dentro. `<p>` não é conteúdo de
  frase: o parser fecha o `<span>` que o envolve antes de abrir o parágrafo, a
  estrutura desmonta e título e resumo saem colados na mesma linha. Quem faz o
  empilhamento é o CSS (`display:block`), não a tag.
