/* =========================================================
   Cenas 3D — Azevedo Lima · Advocacia Criminal
     1. martelo ornamentado, deitado, no hero
     2. estátua da Justiça, que gira conforme o scroll
     3. aura de luz atrás do retrato do advogado
   Tudo é modelado em código: nenhum .glb para baixar,
   nenhuma chamada de rede. Roda em pasta estática.
   ========================================================= */
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

const REDUZIDO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 2);

/* =========================================================
   TECELAGEM
   Uma escultura não é uma pilha de esferas. Todo corpo aqui
   é um casco contínuo costurado a partir de anéis — por isso
   não aparece emenda nenhuma quando a peça gira.
   ========================================================= */
function tecer(aneis, opcoes) {
  const o = opcoes || {};
  const nA = aneis.length;
  const nL = aneis[0].length;
  const cols = nL + 1;              /* costura duplicada: normal e UV limpas */

  const vert = [];
  const uv = [];
  for (let a = 0; a < nA; a++) {
    for (let l = 0; l <= nL; l++) {
      const p = aneis[a][l % nL];
      vert.push(p.x, p.y, p.z);
      uv.push(l / nL, a / (nA - 1));
    }
  }

  const idx = [];
  for (let a = 0; a < nA - 1; a++) {
    for (let l = 0; l < nL; l++) {
      const i0 = a * cols + l;
      const i1 = (a + 1) * cols + l;
      idx.push(i0, i1, i1 + 1, i0, i1 + 1, i0 + 1);
    }
  }

  /* tampas: sem elas a peça fica oca e vaza luz por dentro */
  function tampar(ring, base) {
    const c = new THREE.Vector3();
    ring.forEach((p) => c.add(p));
    c.multiplyScalar(1 / ring.length);
    const ic = vert.length / 3;
    vert.push(c.x, c.y, c.z);
    uv.push(0.5, base ? 0 : 1);
    const off = base ? 0 : (nA - 1) * cols;
    for (let l = 0; l < nL; l++) {
      if (base) idx.push(ic, off + l, off + l + 1);
      else idx.push(ic, off + l + 1, off + l);
    }
  }
  if (o.fecharBase) tampar(aneis[0], true);
  if (o.fecharTopo) tampar(aneis[nA - 1], false);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vert, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* interpolação suave (Catmull-Rom) sobre pontos-chave de um perfil */
function curva(chaves, campo) {
  const ys = chaves.map((c) => c.y);
  const vs = chaves.map((c) => (c[campo] === undefined ? 0 : c[campo]));
  const n = ys.length;
  return function (y) {
    if (y <= ys[0]) return vs[0];
    if (y >= ys[n - 1]) return vs[n - 1];
    let i = 0;
    while (i < n - 2 && ys[i + 1] < y) i++;
    const t = (y - ys[i]) / (ys[i + 1] - ys[i]);
    const p0 = vs[Math.max(i - 1, 0)];
    const p1 = vs[i];
    const p2 = vs[i + 1];
    const p3 = vs[Math.min(i + 2, n - 1)];
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
}

/* um anel elíptico, com modulação angular opcional (as dobras do pano) */
function anelEliptico(y, cx, cz, rx, rz, lados, mod) {
  const p = [];
  for (let i = 0; i < lados; i++) {
    const a = (i / lados) * Math.PI * 2;
    const m = mod ? mod(a, y) : 1;
    p.push(new THREE.Vector3(
      cx + Math.cos(a) * rx * m,
      y,
      cz + Math.sin(a) * rz * m
    ));
  }
  return p;
}

/* corpo de revolução deformado: a base de tudo que é torneado à mão */
function corpoTorneado(chaves, de, ate, passos, lados, mod, opcoes) {
  const fx = curva(chaves, 'rx');
  const fz = curva(chaves, 'rz');
  const fcx = curva(chaves, 'cx');
  const fcz = curva(chaves, 'cz');
  const aneis = [];
  for (let i = 0; i <= passos; i++) {
    const y = de + (ate - de) * (i / passos);
    aneis.push(anelEliptico(y, fcx(y), fcz(y), fx(y), fz(y), lados, mod));
  }
  return tecer(aneis, opcoes);
}


/* torneado clássico a partir de um perfil [raio, altura] */
function torneado(perfil, segmentos) {
  return new THREE.LatheGeometry(
    perfil.map((p) => new THREE.Vector2(p[0], p[1])),
    segmentos || 72
  );
}


/* =========================================================
   TEXTURAS E AMBIENTE
   ========================================================= */

/* estúdio equiretangular pintado em canvas — é o que dá reflexo ao metal */
function ambienteEstudio(renderer, opcoes) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');

  const fundo = g.createLinearGradient(0, 0, 0, 256);
  opcoes.paradas.forEach((p) => fundo.addColorStop(p[0], p[1]));
  g.fillStyle = fundo;
  g.fillRect(0, 0, 512, 256);

  opcoes.focos.forEach((f) => {
    const x = f[0], y = f[1], rx = f[2], ry = f[3], cor = f[4];
    const brilho = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    brilho.addColorStop(0, cor);
    brilho.addColorStop(1, 'rgba(0,0,0,0)');
    g.save();
    g.translate(x, y);
    g.scale(1, ry / Math.max(rx, ry));
    g.translate(-x, -y);
    g.fillStyle = brilho;
    g.fillRect(x - rx * 1.6, y - rx * 1.6, rx * 3.2, rx * 3.2);
    g.restore();
  });

  const textura = new THREE.CanvasTexture(c);
  textura.mapping = THREE.EquirectangularReflectionMapping;
  textura.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromEquirectangular(textura);
  pmrem.dispose();
  textura.dispose();
  return alvo.texture;
}

function texturaMadeira() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#2A1810';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 512;
    const claro = Math.random() > 0.45;
    g.strokeStyle = claro
      ? 'rgba(132, 82, 44,' + (0.05 + Math.random() * 0.17) + ')'
      : 'rgba(12, 6, 3,' + (0.06 + Math.random() * 0.22) + ')';
    g.lineWidth = 0.6 + Math.random() * 2.6;
    g.beginPath();
    g.moveTo(x, -10);
    const curvatura = (Math.random() - 0.5) * 26;
    g.bezierCurveTo(x + curvatura, 170, x - curvatura, 340, x + curvatura * 0.4, 522);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function texturaMancha(paradas) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  paradas.forEach((p) => grad.addColorStop(p[0], p[1]));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


function criarRenderer(canvas) {
  const r = new THREE.WebGLRenderer({
    canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance'
  });
  r.setPixelRatio(DPR);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  return r;
}

function acompanharTamanho(canvas, renderer, camera) {
  function ajustar() {
    const l = canvas.clientWidth || 1;
    const a = canvas.clientHeight || 1;
    renderer.setSize(l, a, false);
    camera.aspect = l / a;
    camera.updateProjectionMatrix();
  }
  ajustar();
  if ('ResizeObserver' in window) new ResizeObserver(ajustar).observe(canvas);
  else window.addEventListener('resize', ajustar);
  return ajustar;
}

function quandoVisivel(el, aoMudar) {
  if (!('IntersectionObserver' in window)) { aoMudar(true); return; }
  new IntersectionObserver(function (e) { aoMudar(e[0].isIntersecting); }, { threshold: 0.01 }).observe(el);
}

/* =========================================================
   CENA 1 — O MARTELO
   Deitado, cabeça à esquerda, vestido de ouro: capitéis
   moldurados nas duas pontas, faixas de contas, filetes
   gravados, virola e pomo torneados.
   A luz percorre o quadro inteiro atrás dele.
   ========================================================= */
function cenaMartelo() {
  const canvas = document.getElementById('canvas-martelo');
  if (!canvas) return;

  const renderer = criarRenderer(canvas);
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const ajustar = acompanharTamanho(canvas, renderer, camera);

  cena.environment = ambienteEstudio(renderer, {
    paradas: [[0, '#1c1206'], [0.42, '#3a2410'], [0.56, '#0d0806'], [1, '#050403']],
    focos: [
      [150, 96, 130, 60, 'rgba(255,196,116,.95)'],
      [380, 132, 96, 44, 'rgba(255,150,60,.55)'],
      [60, 40, 70, 34, 'rgba(255,235,205,.4)']
    ]
  });
  cena.environmentIntensity = 1.0;

  /* --- materiais --- */
  const veios = texturaMadeira();
  const madeira = new THREE.MeshPhysicalMaterial({
    color: 0x8A5730, map: veios, roughness: 0.38, metalness: 0.0,
    clearcoat: 0.78, clearcoatRoughness: 0.18, envMapIntensity: 1.55
  });
  const ouro = new THREE.MeshPhysicalMaterial({
    color: 0xC9A75C, metalness: 1.0, roughness: 0.15, envMapIntensity: 1.85
  });
  const ouroEscuro = new THREE.MeshPhysicalMaterial({
    color: 0x8A6E33, metalness: 1.0, roughness: 0.34, envMapIntensity: 1.2
  });

  /* --- peças ---
     A cabeça é torneada em pé e depois deitada no eixo Z. O cabo sai
     do MEIO da lateral dela, em ângulo reto: antes ele nascia da ponta,
     o que não existe em martelo nenhum. */

  /* Contas: o raio ondula com o ângulo e incha no meio da faixa.
     Sai uma peça só — 30 esferas soltas seriam 30 chamadas de desenho. */
  function faixaDeContas(centro, altura, raio, contas, relevo, material) {
    const y0 = centro - altura / 2;
    const y1 = centro + altura / 2;
    const chaves = [{ y: y0, rx: raio, rz: raio }, { y: y1, rx: raio, rz: raio }];
    const g = corpoTorneado(chaves, y0, y1, 22, contas * 4, function (a, y) {
      const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
      return 1 + relevo * Math.sin(a * contas) * Math.sin(Math.PI * t);
    }, {});
    return new THREE.Mesh(g, material);
  }

  /* ---------- a cabeça ---------- */
  const cabeca = new THREE.Group();

  cabeca.add(new THREE.Mesh(torneado([
    [0.000, -0.760], [0.250, -0.758], [0.360, -0.748], [0.408, -0.730],
    [0.424, -0.700], [0.432, -0.480], [0.440, -0.180], [0.442, 0.000],
    [0.440, 0.180], [0.432, 0.480], [0.424, 0.700], [0.408, 0.730],
    [0.360, 0.748], [0.250, 0.758], [0.000, 0.760]
  ], 96), madeira));

  /* capitel de ouro das pontas: molduras, anéis e face de bater */
  const perfilCapitel = [
    [0.000, 0.676], [0.320, 0.676], [0.450, 0.684], [0.462, 0.702],
    [0.450, 0.720], [0.436, 0.736], [0.436, 0.762], [0.462, 0.778],
    [0.466, 0.800], [0.448, 0.816], [0.432, 0.830], [0.432, 0.856],
    [0.454, 0.872], [0.456, 0.892], [0.436, 0.908], [0.404, 0.926],
    [0.350, 0.942], [0.268, 0.952], [0.164, 0.958], [0.076, 0.960],
    [0.000, 0.961]
  ];
  [1, -1].forEach((lado) => {
    const capitel = new THREE.Mesh(torneado(perfilCapitel, 96), ouro);
    capitel.scale.y = lado;
    cabeca.add(capitel);
  });
  [0.676, -0.676].forEach((y) => {
    cabeca.add(faixaDeContas(y, 0.064, 0.446, 28, 0.052, ouro));
  });

  /* o anel do meio marca a boca onde o cabo entra */
  cabeca.add(new THREE.Mesh(torneado([
    [0.444, -0.164], [0.464, -0.144], [0.466, -0.112], [0.450, -0.092],
    [0.450, 0.092], [0.466, 0.112], [0.464, 0.144], [0.444, 0.164]
  ], 96), ouro));
  cabeca.add(faixaDeContas(0, 0.052, 0.452, 34, 0.036, ouroEscuro));

  /* filetes finos: leem como gravação, não como aro */
  [0.400, -0.400].forEach((y) => {
    cabeca.add(new THREE.Mesh(torneado([
      [0.436, y - 0.018], [0.450, y - 0.008], [0.450, y + 0.008], [0.436, y + 0.018]
    ], 96), ouroEscuro));
  });

  cabeca.rotation.x = Math.PI / 2;      /* deita a cabeça no eixo Z */

  /* ---------- o cabo, perpendicular à cabeça ---------- */
  const cabo = new THREE.Group();

  /* nasce dentro da cabeça (y -0.12) e sai pela lateral dela */
  cabo.add(new THREE.Mesh(torneado([
    [0.000, -3.180], [0.116, -3.166], [0.154, -3.124], [0.164, -3.058],
    [0.150, -2.992], [0.140, -2.860], [0.136, -2.620], [0.128, -2.280],
    [0.122, -1.940], [0.124, -1.600], [0.132, -1.320], [0.146, -1.090],
    [0.166, -0.940], [0.180, -0.800], [0.186, -0.640], [0.180, -0.400],
    [0.170, -0.150], [0.000, -0.120]
  ], 64), madeira));

  /* virola: a peça de ouro que trava o cabo na boca da cabeça */
  cabo.add(new THREE.Mesh(torneado([
    [0.000, -0.900], [0.152, -0.896], [0.164, -0.870], [0.160, -0.836],
    [0.180, -0.810], [0.184, -0.780], [0.168, -0.756], [0.172, -0.722],
    [0.194, -0.692], [0.200, -0.660], [0.184, -0.632], [0.190, -0.596],
    [0.196, -0.520], [0.190, -0.462], [0.000, -0.450]
  ], 72), ouro));

  /* anel do meio do cabo */
  cabo.add(new THREE.Mesh(torneado([
    [0.124, -1.900], [0.146, -1.878], [0.148, -1.832], [0.144, -1.796],
    [0.146, -1.750], [0.126, -1.728]
  ], 64), ouro));
  cabo.add(faixaDeContas(-1.814, 0.046, 0.138, 22, 0.05, ouroEscuro));

  /* pomo torneado na ponta */
  cabo.add(new THREE.Mesh(torneado([
    [0.000, -3.330], [0.086, -3.324], [0.140, -3.298], [0.172, -3.256],
    [0.182, -3.208], [0.170, -3.164], [0.186, -3.128], [0.174, -3.092],
    [0.144, -3.058], [0.132, -3.022], [0.138, -2.982], [0.118, -2.952],
    [0.000, -2.942]
  ], 72), ouro));

  cabo.rotation.z = Math.PI / 2;        /* manda o cabo para +X */

  const pecas = new THREE.Group();
  pecas.add(cabeca);
  pecas.add(cabo);
  pecas.position.x = -1.46;             /* centra: meia cabeça, meio cabo */

  const martelo = new THREE.Group();
  martelo.add(pecas);

  const pivo = new THREE.Group();
  pivo.add(martelo);
  cena.add(pivo);

  /* deitado, cabeça à esquerda, visto de três quartos */
  const baseRot = { x: 0.16, y: -0.62, z: -0.13 };
  pivo.rotation.set(baseRot.x, baseRot.y, baseRot.z);

  /* --- o clarão atrás da peça: é ele que segue o cursor --- */
  const clarao = new THREE.Mesh(
    new THREE.PlaneGeometry(9.4, 9.4),
    new THREE.MeshBasicMaterial({
      map: texturaMancha([
        [0, 'rgba(255,214,150,1)'], [0.16, 'rgba(255,166,64,.72)'],
        [0.42, 'rgba(214,104,22,.22)'], [1, 'rgba(0,0,0,0)']
      ]),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0
    })
  );
  clarao.position.z = -2.6;
  cena.add(clarao);

  /* --- luz --- */
  const luzChave = new THREE.PointLight(0xFFB258, 30, 30, 2);
  luzChave.position.set(0, 0.4, -1.6);
  cena.add(luzChave);

  const luzFrente = new THREE.DirectionalLight(0xFFF1DC, 2.0);
  luzFrente.position.set(-3.4, 3.2, 4.2);
  cena.add(luzFrente);

  const luzBorda = new THREE.DirectionalLight(0xC9A75C, 0.9);
  luzBorda.position.set(2.8, -1.6, -2.4);
  cena.add(luzBorda);

  cena.add(new THREE.AmbientLight(0x33241A, 1.15));

  /* --- animação --- */
  let visivel = true;
  quandoVisivel(canvas, (v) => { visivel = v; });

  const suaveP = { x: 0, y: 0 };
  const inicio = performance.now();
  let opacidadeClarao = 0;

  function quadro() {
    requestAnimationFrame(quadro);
    if (!visivel) return;

    const t = (performance.now() - inicio) / 1000;
    const p = window.__ponteiro || { x: 0, y: 0 };
    suaveP.x += (p.x - suaveP.x) * 0.05;
    suaveP.y += (p.y - suaveP.y) * 0.05;

    if (REDUZIDO) {
      pivo.rotation.set(baseRot.x, baseRot.y, baseRot.z);
    } else {
      pivo.rotation.x = baseRot.x + Math.cos(t * 0.5) * 0.022 - suaveP.y * 0.14;
      pivo.rotation.y = baseRot.y + suaveP.x * 0.30;
      pivo.rotation.z = baseRot.z + Math.sin(t * 0.62) * 0.022;
      pivo.position.y = Math.sin(t * 0.85) * 0.06;
    }

    /* entrada: a câmera fecha e a luz acende */
    const entrada = Math.min(t / 1.9, 1);
    const suavizada = 1 - Math.pow(1 - entrada, 3);
    const largo = camera.aspect > 1 ? 1 : 1 + (1 - camera.aspect) * 0.85;
    camera.position.z = (11.6 - 1.6 * suavizada) * largo;
    camera.lookAt(0, 0, 0);

    opacidadeClarao += (0.7 * suavizada - opacidadeClarao) * 0.06;
    clarao.material.opacity = opacidadeClarao;

    /* a fonte da luz percorre o quadro inteiro atrás da peça */
    const alvoX = suaveP.x * 4.2;
    const alvoY = -suaveP.y * 3.0;
    clarao.position.x += (alvoX - clarao.position.x) * 0.07;
    clarao.position.y += (alvoY - clarao.position.y) * 0.07;
    luzChave.position.x += (alvoX * 0.62 - luzChave.position.x) * 0.08;
    luzChave.position.y += (0.4 + alvoY * 0.62 - luzChave.position.y) * 0.08;
    luzChave.intensity = 30 * suavizada;

    renderer.render(cena, camera);
  }

  ajustar();
  camera.position.set(0, 0, 11.6);
  camera.lookAt(0, 0, 0);
  quadro();
}

/* =========================================================
   CENA 2 — A ESTÁTUA DA JUSTIÇA
   Modelo esculpido de verdade (models/estatua-justica.glb), não
   geometria montada em código: primitiva empilhada não chega perto.
   Baixa só quando a seção se aproxima, para não disputar banda
   com o hero. Gira no próprio eixo conforme o scroll da página.
   ========================================================= */
function cenaJustica() {
  const canvas = document.getElementById('canvas-justica');
  if (!canvas) return;

  const renderer = criarRenderer(canvas);
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
  renderer.toneMappingExposure = 0.98;
  const ajustar = acompanharTamanho(canvas, renderer, camera);

  cena.environment = ambienteEstudio(renderer, {
    paradas: [[0, '#ffffff'], [0.36, '#eae7df'], [0.52, '#8e877e'], [0.78, '#4a443d'], [1, '#26221e']],
    focos: [
      [120, 58, 118, 58, 'rgba(255,255,255,1)'],
      [352, 96, 104, 46, 'rgba(255,231,196,.8)'],
      [468, 44, 64, 34, 'rgba(255,248,236,.7)'],
      [250, 206, 130, 46, 'rgba(120,96,66,.5)']
    ]
  });

  /* O bronze é aplicado por cima do material do arquivo: o modelo vem
     com cor de estúdio e aqui ele precisa combinar com o resto do site. */
  const bronze = new THREE.MeshStandardMaterial({
    color: 0x8A6333, metalness: 0.92, roughness: 0.44, envMapIntensity: 1.7
  });

  const eixo = new THREE.Group();
  cena.add(eixo);

  /* sombra de contato, para a peça não parecer flutuando */
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 6.4),
    new THREE.MeshBasicMaterial({
      map: texturaMancha([[0, 'rgba(0,0,0,.5)'], [0.30, 'rgba(0,0,0,.2)'], [1, 'rgba(0,0,0,0)']]),
      transparent: true, depthWrite: false, opacity: 0
    })
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.02;
  cena.add(sombra);

  /* --- luz --- */
  const ambiente = new THREE.AmbientLight(0xFFF6EA, 0.42);
  cena.add(ambiente);

  const chave = new THREE.DirectionalLight(0xFFF6EA, 2.7);
  chave.position.set(-4.6, 9.0, 6.4);
  cena.add(chave);

  /* fria de propósito: é o azulado dela nos realces que dá liga de bronze */
  const preencher = new THREE.DirectionalLight(0xBACEE4, 0.9);
  preencher.position.set(5.6, 3.0, 3.6);
  cena.add(preencher);

  const contorno = new THREE.DirectionalLight(0xE0B269, 2.2);
  contorno.position.set(1.4, 6.0, -6.2);
  cena.add(contorno);

  /* ---------------------------------------------------------
     CARGA PREGUIÇOSA — o .glb só desce quando a seção chega perto
     --------------------------------------------------------- */
  let peca = null;
  let entrada = 0;
  let pedido = false;

  function carregar() {
    if (pedido) return;
    pedido = true;
    new GLTFLoader().load('models/estatua-justica.glb', function (gltf) {
      peca = gltf.scene;
      peca.traverse(function (o) {
        if (!o.isMesh) return;
        /* o arquivo vem sem normais (soldado para caber): calcula aqui */
        if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
        o.material = bronze;
        o.frustumCulled = false;
      });
      peca.rotation.y = Math.PI;   /* o modelo nasce de costas para a câmera */
      eixo.add(peca);
      canvas.classList.add('pronta');
    }, undefined, function (erro) {
      console.warn('Estátua indisponível:', erro);
    });
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting) carregar();
    }, { rootMargin: '900px 0px' }).observe(canvas);
  } else {
    carregar();
  }

  /* ---------------------------------------------------------
     O GIRO VEM DO SCROLL — para um lado descendo, para o outro
     subindo. Como é lido da POSIÇÃO (e não da direção), voltar a
     página desfaz o giro pelo mesmo caminho. A âncora deixa a peça
     de frente quando a seção está no meio da tela.
     --------------------------------------------------------- */
  const ALTURA_ALVO = 11.6;
  const LARGURA_ALVO = 6.0;
  const TG = Math.tan((26 * Math.PI / 180) / 2);
  const OLHAR = 5.2;

  let giro = -0.19;
  let giroAlvo = -0.19;
  let ancora = 0;
  const GIRO_POR_PIXEL = 0.0015;
  const secao = canvas.closest('.justica');

  function medirAncora() {
    if (!secao) { ancora = 0; return; }
    const r = secao.getBoundingClientRect();
    const topo = r.top + (window.scrollY || window.pageYOffset || 0);
    ancora = topo + r.height / 2 - window.innerHeight / 2;
  }
  function lerScroll() {
    const y = window.scrollY || window.pageYOffset || 0;
    giroAlvo = -0.19 + (y - ancora) * GIRO_POR_PIXEL;
  }
  function remedir() { medirAncora(); lerScroll(); giro = giroAlvo; }

  window.addEventListener('scroll', lerScroll, { passive: true });
  window.addEventListener('resize', remedir, { passive: true });
  window.addEventListener('load', remedir);
  remedir();

  let visivel = false;
  quandoVisivel(canvas, function (v) { visivel = v; });

  const inicio = performance.now();

  function quadro() {
    requestAnimationFrame(quadro);
    if (!visivel) return;

    const t = (performance.now() - inicio) / 1000;

    if (REDUZIDO) {
      eixo.rotation.y = -0.19;
    } else {
      giro += (giroAlvo - giro) * 0.075;
      /* respiro mínimo: parada, a peça não fica congelada */
      eixo.rotation.y = giro + Math.sin(t * 0.42) * 0.012;
    }

    /* a distância sai do enquadramento, não da proporção da tela */
    const distancia = Math.max(
      ALTURA_ALVO / (2 * TG),
      (LARGURA_ALVO / Math.max(camera.aspect, 0.30)) / (2 * TG)
    );
    camera.position.z += (distancia - camera.position.z) * 0.2;
    camera.position.y = 4.7;
    camera.lookAt(0, OLHAR, 0);

    /* a iluminação acompanha a virada da página para o claro */
    const luz = typeof window.__luz === 'number' ? window.__luz : 1;
    cena.environmentIntensity = 0.16 + 1.12 * luz;
    ambiente.intensity = 0.10 + 0.40 * luz;
    chave.intensity = 0.42 + 2.35 * luz;
    preencher.intensity = 0.10 + 0.82 * luz;
    contorno.intensity = 2.6 - 0.6 * luz;

    if (peca) {
      entrada += (1 - entrada) * 0.05;
      const suave = 1 - Math.pow(1 - Math.min(entrada, 1), 3);
      eixo.scale.setScalar(0.94 + 0.06 * suave);
      sombra.material.opacity = 0.42 * luz * suave;
    }

    renderer.render(cena, camera);
  }

  ajustar();
  camera.position.set(0, 4.7, ALTURA_ALVO / (2 * TG));
  camera.lookAt(0, OLHAR, 0);
  quadro();
}

/* =========================================================
   CENA 3 — A AURA
   Malha de luz atrás do retrato do advogado. Um plano só com
   shader próprio: mais barato que qualquer imagem de fundo e
   nunca repete o mesmo quadro.
   ========================================================= */
function cenaAura() {
  const canvas = document.getElementById('canvas-aura');
  if (!canvas) return;

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(DPR, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const cena = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      tempo: { value: 0 },
      proporcao: { value: 1 },
      forca: { value: 0 }
    },
    vertexShader: [
      'varying vec2 vUv;',
      'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
    ].join('\n'),
    fragmentShader: [
      'precision highp float;',
      'uniform float tempo;',
      'uniform float proporcao;',
      'uniform float forca;',
      'varying vec2 vUv;',

      'float onda(vec2 p, float f, float v){',
      '  return sin(p.x * f + tempo * v) * cos(p.y * f * 0.78 - tempo * v * 0.66);',
      '}',

      'void main(){',
      '  vec2 p = (vUv - 0.5) * vec2(proporcao * 1.35, 1.0);',

      /* três camadas em velocidades diferentes: nunca fecha o ciclo */
      '  float v = 0.0;',
      '  v += onda(p, 2.9, 0.115) * 0.50;',
      '  v += onda(p + vec2(0.42, 0.18), 5.3, -0.082) * 0.30;',
      '  v += onda(p * 1.7 + vec2(1.15, 0.34), 9.1, 0.061) * 0.17;',
      '  v = v * 0.5 + 0.5;',

      /* filamentos finos: o que dá a leitura de malha, e não de borrão */
      '  float fio = abs(sin(v * 9.4 + tempo * 0.05));',
      '  fio = pow(1.0 - fio, 5.0);',

      '  float d = length(p * vec2(0.86, 1.12));',
      '  float vinheta = smoothstep(1.02, 0.10, d);',

      '  vec3 fundo  = vec3(0.031, 0.024, 0.018);',
      '  vec3 bronze = vec3(0.40, 0.245, 0.085);',
      '  vec3 ouro   = vec3(0.84, 0.66, 0.33);',

      '  vec3 cor = mix(fundo, bronze, smoothstep(0.33, 0.80, v));',
      '  cor = mix(cor, ouro, smoothstep(0.70, 0.99, v) * 0.50);',
      '  cor += ouro * fio * 0.42;',
      '  cor *= vinheta * forca;',

      /* grão: sem ele o degradê fica em faixas nas telas de 8 bits */
      '  float g = fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453);',
      '  cor += (g - 0.5) * 0.022;',

      '  gl_FragColor = vec4(max(cor, 0.0), 1.0);',
      '}'
    ].join('\n')
  });

  cena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  function ajustar() {
    const l = canvas.clientWidth || 1;
    const a = canvas.clientHeight || 1;
    renderer.setSize(l, a, false);
    material.uniforms.proporcao.value = l / a;
  }
  ajustar();
  if ('ResizeObserver' in window) new ResizeObserver(ajustar).observe(canvas);
  else window.addEventListener('resize', ajustar);

  let visivel = false;
  quandoVisivel(canvas, (v) => { visivel = v; });

  const inicio = performance.now();
  let forca = 0;

  function quadro() {
    requestAnimationFrame(quadro);
    if (!visivel) return;
    const t = (performance.now() - inicio) / 1000;
    material.uniforms.tempo.value = REDUZIDO ? 0 : t;
    forca += (1 - forca) * 0.03;
    material.uniforms.forca.value = forca;
    renderer.render(cena, camera);
  }
  quadro();
}

/* =========================================================
   ARRANQUE
   ========================================================= */
function iniciar() {
  try {
    const teste = document.createElement('canvas');
    if (!(teste.getContext('webgl2') || teste.getContext('webgl'))) {
      document.documentElement.classList.add('sem-webgl');
      return;
    }
    cenaMartelo();
    cenaJustica();
    cenaAura();
  } catch (erro) {
    document.documentElement.classList.add('sem-webgl');
    console.warn('Cenas 3D indisponíveis:', erro);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
else iniciar();
