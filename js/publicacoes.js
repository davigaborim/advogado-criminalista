/* =========================================================
   PUBLICAÇÕES — a única parte do site que não é estática

   O site continua sendo HTML solto numa pasta. O que vem de fora
   são os textos: o escritório escreve no painel do Velo Publica e
   estas três telas leem o resultado por HTTP.

     index.html        as 3 últimas, em § 04
     publicacoes.html  todas, com filtro por categoria
     publicacao.html   uma, por ?p=slug

   REGRA DE OURO: se o servidor não responder, a página tem que
   continuar de pé. Nada aqui pode derrubar o resto do site — por
   isso todo caminho de erro termina numa frase em português no
   lugar da lista, e nunca num throw solto.

   Trocar de cliente = mexer só nas duas linhas de CONFIG abaixo.
   ========================================================= */
(function () {
  'use strict';

  var CONFIG = {
    /* Endereço do servidor de publicações, sem barra no fim.
       Em produção: 'https://publica.velo.app.br' (ou o domínio que
       você apontar pro app na Hostinger).
       Para testar com o servidor rodando na sua máquina, troque por
       'http://localhost:4100'. */
    api: 'https://publica.velo.app.br',

    /* O slug deste cliente dentro do servidor. É o que separa as
       publicações do advogado das do próximo site que usar o mesmo
       servidor. Tem que bater com o slug cadastrado no painel. */
    site: 'azevedo-lima'
  };

  /* Aberto na sua máquina, fala com o servidor da sua máquina.
     Sem isto, testar local exigia editar a linha do `api` acima e lembrar
     de desfazer antes de publicar — e a vez que se esquece é a vez que
     vai pro ar apontando pra localhost. */
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    CONFIG.api = location.protocol + '//' + location.hostname + ':4100';
  }

  /* ---------------------------------------------------------
     utilidades
     --------------------------------------------------------- */

  /* Tudo que vem do servidor entra na página por textContent ou por
     este escape. O conteúdo é escrito por quem tem login, mas "veio
     de alguém autenticado" nunca é motivo para injetar HTML cru. */
  function escapar(txt) {
    return String(txt == null ? '' : txt)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  function dataCurta(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear();
  }

  function dataLonga(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /* Caminho de imagem: o servidor devolve "/uploads/xyz.jpg", que
     resolvido contra o site estático apontaria pro lugar errado. */
  function midia(caminho) {
    if (!caminho) return '';
    if (/^https?:\/\//i.test(caminho)) return caminho;
    return CONFIG.api + (caminho.charAt(0) === '/' ? '' : '/') + caminho;
  }

  function buscar(rota) {
    return fetch(CONFIG.api + '/api/' + encodeURIComponent(CONFIG.site) + rota, {
      headers: { Accept: 'application/json' },
      /* sem cookie: é leitura pública, e mandar credencial pra outro
         domínio só faria o CORS ficar mais estrito à toa */
      credentials: 'omit'
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  var SETA =
    '<svg class="pub__seta" viewBox="0 0 26 10" aria-hidden="true">' +
    '<path d="M0 5h24M20 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';

  /* Uma linha da lista. O <li> é o mesmo nas três telas. */
  function linha(pub) {
    var comCapa = !!pub.capa;
    var url = 'publicacao.html?p=' + encodeURIComponent(pub.slug);

    /* Tudo aqui dentro é <span>, nunca <p>. O bloco inteiro mora dentro de
       um <a>, e <p> não é conteúdo de frase: o parser fecha o <span> que o
       envolve antes de abrir o parágrafo, e a linha inteira desmonta —
       título e resumo saem colados na mesma linha. Quem faz o empilhamento
       é o CSS (display:block), não a tag. */
    var meta = '<span class="pub__meta">' + escapar(pub.categoriaNome || 'Publicação');
    if (pub.publicadoEm) meta += '<i>·</i>' + escapar(dataCurta(pub.publicadoEm));
    /* O separador entra DENTRO do .pub__min: no celular a linha de meta some
       com o tempo de leitura (media query), e um "·" solto ficaria pendurado
       no fim da linha. */
    if (pub.minutos) meta += '<span class="pub__min"><i>·</i>' + pub.minutos + ' min de leitura</span>';
    meta += '</span>';

    return (
      '<li class="pub' + (comCapa ? ' pub--capa' : '') + '">' +
        '<a class="pub__link" href="' + escapar(url) + '">' +
          (comCapa
            ? '<img class="pub__capa" src="' + escapar(midia(pub.capa)) + '" alt="" loading="lazy" decoding="async">'
            : '') +
          '<span class="pub__texto">' +
            meta +
            '<span class="pub__titulo">' + escapar(pub.titulo) + '</span>' +
            (pub.resumo ? '<span class="pub__resumo">' + escapar(pub.resumo) + '</span>' : '') +
          '</span>' +
          SETA +
        '</a>' +
      '</li>'
    );
  }

  /* ---------------------------------------------------------
     1 · A LISTA  (home e publicacoes.html usam a mesma)
     --------------------------------------------------------- */
  var lista = document.querySelector('[data-pubs]');
  var estado = document.querySelector('[data-pubs-estado]');
  var rodape = document.querySelector('[data-pubs-rodape]');
  var filtros = document.querySelector('[data-pubs-filtros]');

  function dizer(texto) {
    if (!estado) return;
    estado.textContent = texto;
    estado.hidden = false;
  }

  function desenharLista(itens) {
    if (!itens.length) {
      if (lista) lista.hidden = true;
      dizer('Ainda não há publicações por aqui. Em breve.');
      return;
    }
    lista.innerHTML = itens.map(linha).join('');
    lista.hidden = false;
    if (estado) estado.hidden = true;
    if (rodape) rodape.hidden = false;
  }

  function carregarLista(categoria) {
    var limite = parseInt(lista.getAttribute('data-limite'), 10) || 0;
    var q = [];
    if (limite) q.push('limite=' + limite);
    if (categoria) q.push('categoria=' + encodeURIComponent(categoria));

    dizer('Carregando as publicações…');
    if (lista) lista.hidden = true;
    if (rodape) rodape.hidden = true;

    buscar('/publicacoes' + (q.length ? '?' + q.join('&') : ''))
      .then(function (dados) { desenharLista(dados.itens || []); })
      .catch(function () {
        if (lista) lista.hidden = true;
        /* Não dizer "erro 500" nem "failed to fetch" pra quem está lendo
           o site de um advogado. A frase serve pro visitante, não pra mim. */
        dizer('Não foi possível carregar as publicações agora. Tente recarregar a página em instantes.');
      });
  }

  /* filtro por categoria — só existe em publicacoes.html */
  function montarFiltros(categorias, ativa) {
    if (!filtros || !categorias || !categorias.length) return;
    var html = ['<button type="button" class="filtro' + (ativa ? '' : ' filtro--ativo') + '" data-cat="">Todas</button>'];
    categorias.forEach(function (c) {
      html.push(
        '<button type="button" class="filtro' + (ativa === c.slug ? ' filtro--ativo' : '') +
        '" data-cat="' + escapar(c.slug) + '">' + escapar(c.nome) + '</button>'
      );
    });
    filtros.innerHTML = html.join('');
    filtros.hidden = false;

    filtros.addEventListener('click', function (e) {
      var alvo = e.target.closest('[data-cat]');
      if (!alvo) return;
      var cat = alvo.getAttribute('data-cat');
      [].forEach.call(filtros.children, function (b) {
        b.classList.toggle('filtro--ativo', b === alvo);
      });
      /* deixa o filtro na URL: dá pra mandar o link de uma categoria */
      var url = cat ? '?c=' + encodeURIComponent(cat) : location.pathname;
      history.replaceState(null, '', url);
      carregarLista(cat);
    });
  }

  if (lista) {
    var catInicial = new URLSearchParams(location.search).get('c') || '';
    carregarLista(catInicial);
    if (filtros) {
      buscar('/info')
        .then(function (info) { montarFiltros(info.categorias, catInicial); })
        .catch(function () { /* sem filtro é degradação aceitável: a lista já veio */ });
    }
  }

  /* ---------------------------------------------------------
     2 · A PUBLICAÇÃO  (publicacao.html)
     --------------------------------------------------------- */
  var leitor = document.querySelector('[data-pub-leitor]');

  /* Marcação mínima, à mão. Não é um parser de Markdown e não quer ser:
     é o subconjunto que o editor do painel oferece, e nada além dele
     vira HTML. O texto é escapado ANTES de qualquer regra rodar, então
     um "<script>" digitado no painel sai como texto na tela. */
  function corpoParaHTML(texto) {
    var blocos = escapar(texto).replace(/\r\n/g, '\n').split(/\n{2,}/);
    var fora = [];

    function inline(t) {
      return t
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1<em>$2</em>')
        /* link: só http(s), e o href passa pelo escape de novo */
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
          '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    }

    blocos.forEach(function (bloco) {
      var b = bloco.trim();
      if (!b) return;

      if (/^###\s+/.test(b)) { fora.push('<h3>' + inline(b.replace(/^###\s+/, '')) + '</h3>'); return; }
      if (/^##\s+/.test(b))  { fora.push('<h2>' + inline(b.replace(/^##\s+/, ''))  + '</h2>'); return; }
      if (/^&gt;\s?/.test(b)) {
        fora.push('<blockquote><p>' +
          inline(b.split('\n').map(function (l) { return l.replace(/^&gt;\s?/, ''); }).join(' ')) +
          '</p></blockquote>');
        return;
      }
      if (/^[-*]\s+/.test(b)) {
        fora.push('<ul>' + b.split('\n').map(function (l) {
          return '<li>' + inline(l.replace(/^[-*]\s+/, '')) + '</li>';
        }).join('') + '</ul>');
        return;
      }
      if (/^\d+[.)]\s+/.test(b)) {
        fora.push('<ol>' + b.split('\n').map(function (l) {
          return '<li>' + inline(l.replace(/^\d+[.)]\s+/, '')) + '</li>';
        }).join('') + '</ol>');
        return;
      }
      fora.push('<p>' + inline(b).replace(/\n/g, '<br>') + '</p>');
    });

    return fora.join('\n');
  }

  function desenharLeitor(pub) {
    document.title = pub.titulo + ' · Azevedo Lima Advocacia Criminal';
    var desc = document.querySelector('meta[name="description"]');
    if (desc && pub.resumo) desc.setAttribute('content', pub.resumo);

    var meta = [escapar(pub.categoriaNome || 'Publicação')];
    if (pub.publicadoEm) meta.push(escapar(dataLonga(pub.publicadoEm)));
    if (pub.minutos) meta.push(pub.minutos + ' min de leitura');

    leitor.innerHTML =
      '<article class="artigo">' +
        '<header class="artigo__cabeca">' +
          '<p class="secao__marca">' + meta.join(' <i>·</i> ') + '</p>' +
          '<h1 class="artigo__titulo">' + escapar(pub.titulo) + '</h1>' +
          (pub.resumo ? '<p class="artigo__olho">' + escapar(pub.resumo) + '</p>' : '') +
          (pub.autor ? '<p class="artigo__autor">Por ' + escapar(pub.autor) + '</p>' : '') +
        '</header>' +
        (pub.capa
          ? '<figure class="artigo__capa"><img src="' + escapar(midia(pub.capa)) +
            '" alt="" loading="lazy" decoding="async"></figure>'
          : '') +
        '<div class="artigo__corpo">' + corpoParaHTML(pub.corpo || '') + '</div>' +
        '<footer class="artigo__rodape">' +
          '<p class="artigo__aviso">Conteúdo informativo, sem promessa de resultado e sem referência a caso concreto ' +
            'de cliente do escritório. Cada processo depende dos seus próprios fatos e provas.</p>' +
          '<a class="btn btn--tinta" href="publicacoes.html">Voltar às publicações</a>' +
        '</footer>' +
      '</article>';
  }

  if (leitor) {
    var slug = new URLSearchParams(location.search).get('p');
    if (!slug) {
      leitor.innerHTML = '<p class="pubs__estado">Publicação não informada. ' +
        '<a href="publicacoes.html">Ver todas as publicações</a>.</p>';
    } else {
      buscar('/publicacoes/' + encodeURIComponent(slug))
        .then(function (dados) { desenharLeitor(dados.publicacao); })
        .catch(function (err) {
          leitor.innerHTML = '<p class="pubs__estado">' +
            (/404/.test(err.message)
              ? 'Esta publicação não existe mais ou saiu do ar. '
              : 'Não foi possível carregar esta publicação agora. ') +
            '<a href="publicacoes.html">Ver todas as publicações</a>.</p>';
        });
    }
  }
})();
