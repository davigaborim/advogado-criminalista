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
├── index.html                  página inteira (todo o conteúdo está aqui)
├── css/style.css               design system + todas as seções
├── js/main.js                  scroll, holofote, parallax, menu, FAQ, formulário
├── js/cenas.js                 as três cenas 3D (módulo ES)
├── vendor/three.module.min.js  Three.js r180
├── vendor/three.core.min.js    (o módulo acima importa este — não apagar)
├── images/                     fotos e textura
└── favicon.svg
```

## As cinco seções

| § | Seção | O que tem |
|---|---|---|
| — | `.hero` | martelo 3D, título, botões |
| 01 / 02 | `.justica` | estátua no centro; escritório à esquerda, áreas de atuação à direita |
| 03 | `.advogado` | faixa escura, retrato e credenciais sobre a malha de luz |
| 04 | `.defesa` | as primeiras 48 horas **e** as perguntas, lado a lado |
| 05 | `.plantao` | telefone, endereço e formulário → WhatsApp |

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

É site estático: sobe direto no GitHub Pages, Netlify ou Hostinger.
Todos os caminhos são **relativos**, então funciona tanto na raiz de um
domínio quanto numa subpasta (`usuario.github.io/repo/`). Não há build.

- **GitHub Pages** — já configurado, publica da branch `main`, pasta raiz.
  O `.nojekyll` impede o Jekyll de engolir pastas.
- **Hostinger** — arrastar o conteúdo da pasta para `public_html/`. É só isso;
  não precisa de Node, PHP nem banco.

A única coisa que sai para a rede é o Google Fonts no `<head>`. O resto
(inclusive o Three.js) é servido da própria pasta.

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
| Perguntas frequentes | § 04, blocos `<details class="faq__item">` |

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

---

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

Não há modelo `.glb` para baixar: tudo é **modelado em código**. O ambiente de
reflexo (o "estúdio" que dá brilho ao metal) é um `<canvas>` 2D desenhado na
hora e convertido em mapa equiretangular.

- **`cenaMartelo()`** — martelo deitado, cabeça à esquerda, com capitéis
  moldurados, faixas de contas, filetes, virola e pomo em ouro. A luz âmbar
  atrás dele **acompanha o cursor pela tela inteira** (`window.__ponteiro`,
  normalizado pelo hero e não pela peça). O clarão largo é CSS (`.hero__luz`);
  o `<canvas>` leva máscara radial para a borda não virar um retângulo.
- **`cenaJustica()`** — estátua em bronze que **gira conforme o scroll**: para
  um lado descendo, para o outro subindo. O giro sai da *posição* do scroll, não
  da direção, então voltar a página desfaz o giro pelo mesmo caminho. A âncora
  (`medirAncora()`) deixa a peça de frente quando a seção está no meio da tela.
  O fadeout da base é `mask-image` no `<canvas>`.
- **`cenaAura()`** — plano único com shader próprio, atrás do retrato do
  advogado: três camadas de onda em velocidades diferentes, filamentos de ouro
  e grão para não fazer faixa em tela de 8 bits.

Ambas param de desenhar quando saem da tela (`IntersectionObserver`), e
`prefers-reduced-motion` desliga flutuação, giro e parallax.

### Por que a estátua é "tecida" e não uma pilha de esferas

A primeira versão empilhava `SphereGeometry` e `TorusGeometry` e ficava com cara
de boneco de neve. Agora manto, torso e cabeça são **um casco contínuo**
costurado a partir de anéis (`tecer()` + `corpoTorneado()`): cada anel é uma
elipse cujo raio é modulado pelo ângulo, e é essa modulação que esculpe as
dobras do pano. Braços usam `membro()`, que varre uma curva Catmull-Rom com raio
variável. Nada de primitivas se cruzando — por isso não aparece emenda quando a
peça gira 360°.

O rosto e o cabelo são o mesmo truque: `rosto()` empurra o raio para fora só na
frente (nariz, queixo) e `cachos()` puxa o cabelo para *dentro* da cabeça na
altura do rosto, o que cria a linha do cabelo sem precisar recortar geometria.

---

## Cuidados

- **Publicidade da OAB.** O texto foi escrito dentro do Provimento nº 205/2021
  do CFOAB: sem promessa de resultado, sem depoimento de cliente, sem número de
  causas ganhas. O aviso no rodapé faz parte disso. Ao trocar o texto, manter a
  regra — é o que separa este site de um "site de advogado" que dá problema.
- **`Math.pow(1 - t, n)` com `t` vindo de divisão.** Se `t` passa de 1 por erro
  de ponto flutuante, a base fica negativa e `Math.pow` devolve **NaN** — um anel
  inteiro da malha vira NaN, suja o depth buffer e some com braços, balança e
  espada sem erro nenhum no console além de um aviso de `computeBoundingSphere`.
  Todo `t` que alimenta `Math.pow` aqui passa por `Math.max(0, Math.min(1, …))`.
- **`hidden` + `display`.** O CSS tem `[hidden]{display:none !important}` logo no
  topo. Sem isso, `hidden` não segura elementos com `display:flex`/`grid`
  (menu móvel e mensagens de erro).
- **Nada de `clip-path` para revelar elemento.** Quebra o `IntersectionObserver`
  que dispara as animações de entrada. Usar `opacity`/`transform` ou
  `mask-image`, como está.
