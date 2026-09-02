/* =========================================================
   Azevedo Lima — comportamento da página
     1. transição escuro -> claro guiada pelo scroll
     2. holofote que acompanha o cursor pelo hero inteiro
     3. parallax entre o hero e a estátua
     4. topo que se inverte sobre as faixas escuras
     5. revelações, menu, perguntas e formulário
   ========================================================= */
(function () {
  'use strict';

  var raiz = document.documentElement;
  var reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- utilidades ---------- */
  function limitar(v, a, b) { return v < a ? a : v > b ? b : v; }
  function suave(t) { return t * t * (3 - 2 * t); }
  function misturar(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }
  function rgb(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }

  var COR_ESCURA = [10, 8, 6];
  var COR_CLARA  = [244, 245, 242];
  var FG_ESCURO  = [239, 234, 224];
  var FG_CLARO   = [20, 18, 15];
  var ACENTO_ESC = [201, 167, 92];   /* ouro, sobre o escuro */
  var ACENTO_CLA = [122, 91, 30];    /* bronze, sobre o claro */

  /* =========================================================
     1. TRANSIÇÃO DE COR CONFORME O SCROLL
     ========================================================= */
  var justica = document.querySelector('.justica');
  var topo = document.querySelector('.topo');
  var metaCor = document.querySelector('meta[name="theme-color"]');
  var zap = document.querySelector('.zap');
  var luzProgresso = -1;

  function calcularProgresso() {
    if (!justica) return 1;
    var r = justica.getBoundingClientRect();
    var alcance = window.innerHeight * 0.85;
    return limitar(1 - r.top / alcance, 0, 1);
  }

  function pintar(p) {
    var t = suave(p);
    var fundo = misturar(COR_ESCURA, COR_CLARA, t);
    var frente = misturar(FG_ESCURO, FG_CLARO, t);
    var acento = misturar(ACENTO_ESC, ACENTO_CLA, t);

    raiz.style.setProperty('--pagina-bg', rgb(fundo));
    raiz.style.setProperty('--pagina-fg', rgb(frente));
    raiz.style.setProperty('--acento', rgb(acento));
    raiz.style.setProperty('--pagina-linha',
      'rgba(' + acento[0] + ',' + acento[1] + ',' + acento[2] + ',' +
      (0.22 + 0.06 * t).toFixed(3) + ')');
    raiz.style.setProperty('--escuridao', (1 - t).toFixed(3));

    /* a palavra de fundo: ouro luminoso no escuro, relevo quase invisível no claro */
    raiz.style.setProperty('--agua-cor',
      'rgba(' + acento[0] + ',' + acento[1] + ',' + acento[2] + ',' +
      (0.18 - 0.125 * t).toFixed(3) + ')');

    if (metaCor) metaCor.setAttribute('content', rgb(fundo));
    window.__luz = t;               /* lido pelas cenas 3D */
  }

  /* =========================================================
     2. HOLOFOTE DO HERO
     Ele acompanha o cursor pela tela inteira — antes ficava
     preso atrás da peça, no lado direito.
     ========================================================= */
  var hero = document.querySelector('.hero');
  var palco = document.querySelector('.hero__palco');
  var luz = document.querySelector('.hero__luz');
  var alvo = { x: 0, y: 0 };
  var atual = { x: -1, y: -1 };
  var temPonteiro = false;
  var ponteiro = { x: 0, y: 0 };

  window.__ponteiro = { x: 0, y: 0 };   /* -1..1, lido pela cena do martelo */

  function ancorar() {
    if (!hero) return;
    var h = hero.getBoundingClientRect();
    var cx = h.width / 2;
    var cy = h.height / 2;

    if (temPonteiro) {
      /* a luz vai praticamente até onde o cursor está */
      alvo.x = (ponteiro.x - h.left) * 0.9 + cx * 0.1;
      alvo.y = (ponteiro.y - h.top) * 0.9 + cy * 0.1;
      window.__ponteiro.x = limitar((ponteiro.x - h.left - cx) / cx, -1, 1);
      window.__ponteiro.y = limitar((ponteiro.y - h.top - cy) / cy, -1, 1);
    } else {
      /* sem cursor: deriva lenta, para a luz nunca ficar morta */
      var t = performance.now() / 1000;
      var ax = palco ? (palco.getBoundingClientRect().left + palco.offsetWidth / 2 - h.left) : cx;
      alvo.x = ax + Math.sin(t * 0.32) * 90;
      alvo.y = cy + Math.cos(t * 0.24) * 60;
      window.__ponteiro.x = Math.sin(t * 0.32) * 0.34;
      window.__ponteiro.y = Math.cos(t * 0.24) * 0.24;
    }

    if (atual.x < 0) { atual.x = alvo.x; atual.y = alvo.y; }
  }

  if (hero) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      temPonteiro = true;
      ponteiro.x = e.clientX;
      ponteiro.y = e.clientY;
    }, { passive: true });
    window.addEventListener('pointerleave', function () { temPonteiro = false; }, { passive: true });
  }

  /* =========================================================
     3. PARALLAX  — hero -> estátua
     ========================================================= */
  var camadas = [].slice.call(document.querySelectorAll('[data-parallax]'));
  camadas.forEach(function (el) {
    el.__k = parseFloat(el.getAttribute('data-parallax')) || 0;
  });

  function moverCamadas(y) {
    if (reduzido) return;
    var limite = window.innerHeight * 1.35;
    for (var i = 0; i < camadas.length; i++) {
      var el = camadas[i];
      if (y > limite) {
        if (!el.__parado) { el.style.transform = ''; el.__parado = true; }
        continue;
      }
      el.__parado = false;
      el.style.transform = 'translate3d(0,' + (y * el.__k).toFixed(1) + 'px,0)';
    }
  }

  /* =========================================================
     4. TOPO SOBRE AS FAIXAS ESCURAS
     O corpo da página vira claro, mas o advogado e o plantão
     seguem escuros. Sem isto o menu some dentro deles.
     ========================================================= */
  // A página termina em escuro: contato, perguntas e rodapé são uma faixa só.
  // O rodapé entrou aqui porque, no fim da rolagem, o topo fixo passa por cima
  // dele — sem isto o menu volta a ser texto escuro sobre fundo escuro.
  var escuras = [].slice.call(document.querySelectorAll('.hero, .advogado, .plantao, .perguntas, .rodape'));

  function ajustarTopo() {
    if (!topo) return;
    var altura = topo.offsetHeight + 6;
    var sobreEscuro = false;
    for (var i = 0; i < escuras.length; i++) {
      var r = escuras[i].getBoundingClientRect();
      if (r.top < altura && r.bottom > 0) { sobreEscuro = true; break; }
    }
    topo.classList.toggle('sobre-escuro', sobreEscuro);
  }

  /* =========================================================
     LAÇO PRINCIPAL
     ========================================================= */
  var rodando = false;
  function laco() {
    var y = window.scrollY || window.pageYOffset || 0;

    var p = calcularProgresso();
    if (Math.abs(p - luzProgresso) > 0.0005) {
      luzProgresso = p;
      pintar(p);
    }

    if (topo) topo.classList.toggle('encolhido', y > 40);
    if (zap) zap.classList.toggle('visivel', y > window.innerHeight * 0.9);

    moverCamadas(y);
    ajustarTopo();

    if (luz && p < 1) {
      ancorar();
      atual.x += (alvo.x - atual.x) * 0.085;
      atual.y += (alvo.y - atual.y) * 0.085;
      luz.style.setProperty('--lx', atual.x.toFixed(1) + 'px');
      luz.style.setProperty('--ly', atual.y.toFixed(1) + 'px');
    }
    requestAnimationFrame(laco);
  }

  function iniciarLaco() {
    if (rodando) return;
    rodando = true;
    requestAnimationFrame(laco);
  }

  /* =========================================================
     5. REVELAÇÕES
     ========================================================= */
  var alvos = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduzido) {
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('visivel');
        obs.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });

    var grupos = {};
    [].forEach.call(alvos, function (el) {
      var chave = el.parentElement ? el.parentElement.className : 'x';
      grupos[chave] = (grupos[chave] || 0);
      el.style.setProperty('--atraso', Math.min(grupos[chave], 5) * 0.07 + 's');
      grupos[chave]++;
      obs.observe(el);
    });
  } else {
    [].forEach.call(alvos, function (el) { el.classList.add('visivel'); });
  }

  /* =========================================================
     6. MENU MÓVEL
     ========================================================= */
  var botaoMenu = document.querySelector('.menu-btn');
  var menu = document.getElementById('menu-movel');
  if (botaoMenu && menu) {
    var abrir = function (estado) {
      botaoMenu.setAttribute('aria-expanded', String(estado));
      botaoMenu.setAttribute('aria-label', estado ? 'Fechar menu' : 'Abrir menu');
      menu.hidden = !estado;
      document.body.classList.toggle('menu-aberto', estado);
      document.body.style.overflow = estado ? 'hidden' : '';
    };
    botaoMenu.addEventListener('click', function () {
      abrir(botaoMenu.getAttribute('aria-expanded') !== 'true');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') abrir(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { abrir(false); botaoMenu.focus(); }
    });
  }

  /* =========================================================
     7. PERGUNTAS (acordeão com animação de altura)
     ========================================================= */
  [].forEach.call(document.querySelectorAll('.faq__item'), function (item) {
    var resumo = item.querySelector('summary');
    var corpo = item.querySelector('.faq__resposta');
    if (!resumo || !corpo) return;

    resumo.addEventListener('click', function (e) {
      e.preventDefault();
      if (reduzido || !corpo.animate) { item.open = !item.open; return; }

      if (item.open) {
        var altura = corpo.offsetHeight;
        var saida = corpo.animate(
          [{ height: altura + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
          { duration: 300, easing: 'cubic-bezier(.4,0,.2,1)' }
        );
        saida.onfinish = function () { item.open = false; };
      } else {
        item.open = true;
        var alturaAberta = corpo.offsetHeight;
        corpo.animate(
          [{ height: '0px', opacity: 0 }, { height: alturaAberta + 'px', opacity: 1 }],
          { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' }
        );
      }
    });
  });

  /* =========================================================
     8. FORMULÁRIO -> WHATSAPP
     ========================================================= */
  var NUMERO = '5567999990000';
  var form = document.getElementById('form-contato');

  function mascaraTelefone(v) {
    var d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }

  if (form) {
    var campoFone = document.getElementById('f-fone');
    campoFone.addEventListener('input', function () {
      campoFone.value = mascaraTelefone(campoFone.value);
    });

    var regras = [
      { id: 'f-nome', valido: function (v) { return v.trim().length > 1; } },
      { id: 'f-fone', valido: function (v) { return v.replace(/\D/g, '').length >= 10; } },
      { id: 'f-caso', valido: function (v) { return v.trim().length > 3; } }
    ];

    var marcarErro = function (id, erro) {
      var el = document.getElementById(id);
      var aviso = document.querySelector('[data-erro="' + id + '"]');
      el.closest('.campo').classList.toggle('invalido', erro);
      el.setAttribute('aria-invalid', String(erro));
      if (aviso) aviso.hidden = !erro;
    };

    regras.forEach(function (r) {
      var el = document.getElementById(r.id);
      el.addEventListener('input', function () {
        if (r.valido(el.value)) marcarErro(r.id, false);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var primeiroInvalido = null;

      regras.forEach(function (r) {
        var el = document.getElementById(r.id);
        var ok = r.valido(el.value);
        marcarErro(r.id, !ok);
        if (!ok && !primeiroInvalido) primeiroInvalido = el;
      });

      if (primeiroInvalido) { primeiroInvalido.focus(); return; }

      var texto =
        'Olá. Meu nome é ' + document.getElementById('f-nome').value.trim() + '.\n' +
        'Telefone: ' + document.getElementById('f-fone').value.trim() + '\n\n' +
        document.getElementById('f-caso').value.trim();

      window.open('https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    });
  }

  /* =========================================================
     9. ARRANQUE
     ========================================================= */
  var ano = document.getElementById('ano');
  if (ano) ano.textContent = new Date().getFullYear();

  pintar(calcularProgresso());
  ajustarTopo();
  iniciarLaco();

  requestAnimationFrame(function () {
    document.body.classList.add('pronto');
    if (luz) luz.style.setProperty('--luz-op', '1');
  });
})();
