/* =========================================================
   Cenas 3D — Azevedo Lima · Advocacia Criminal
     1. martelo ornamentado, deitado, no hero
     2. estátua da Justiça, que gira conforme o scroll
     3. aura de luz atrás do retrato do advogado
   Tudo é modelado em código: nenhum .glb para baixar,
   nenhuma chamada de rede. Roda em pasta estática.
   ========================================================= */
import * as THREE from '../vendor/three.module.min.js';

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

/* membro tubular de raio variável, seguindo uma espinha curva */
function membro(pontos, raios, lados, material, passos) {
  const c = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const n = passos || 44;
  const quadros = c.computeFrenetFrames(n, false);
  const fr = curva(raios.map((r, i) => ({ y: i / (raios.length - 1), r: r })), 'r');

  const aneis = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const centro = c.getPointAt(t);
    const N = quadros.normals[i];
    const B = quadros.binormals[i];
    const r = fr(t);
    const ring = [];
    for (let l = 0; l < lados; l++) {
      const a = (l / lados) * Math.PI * 2;
      const co = Math.cos(a) * r;
      const si = Math.sin(a) * r;
      ring.push(new THREE.Vector3(
        centro.x + N.x * co + B.x * si,
        centro.y + N.y * co + B.y * si,
        centro.z + N.z * co + B.z * si
      ));
    }
    aneis.push(ring);
  }
  return new THREE.Mesh(tecer(aneis, { fecharBase: true, fecharTopo: true }), material);
}

/* torneado clássico a partir de um perfil [raio, altura] */
function torneado(perfil, segmentos) {
  return new THREE.LatheGeometry(
    perfil.map((p) => new THREE.Vector2(p[0], p[1])),
    segmentos || 72
  );
}

function barra(a, b, raio, material, lados) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, dir.length(), lados || 8), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return m;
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

/* ruído suave — vira mapa de rugosidade e tira o brilho de plástico */
function texturaRuido(minimo, maximo) {
  const pequeno = document.createElement('canvas');
  pequeno.width = pequeno.height = 48;
  const pg = pequeno.getContext('2d');
  const dados = pg.createImageData(48, 48);
  for (let i = 0; i < 48 * 48; i++) {
    const v = Math.round((minimo + Math.random() * (maximo - minimo)) * 255);
    dados.data[i * 4] = v;
    dados.data[i * 4 + 1] = v;
    dados.data[i * 4 + 2] = v;
    dados.data[i * 4 + 3] = 255;
  }
  pg.putImageData(dados, 0, 0);

  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.drawImage(pequeno, 0, 0, 256, 256);
  g.globalAlpha = 0.4;
  g.drawImage(pequeno, -34, 22, 396, 396);
  g.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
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
    color: 0x6E4224, map: veios, roughness: 0.36, metalness: 0.0,
    clearcoat: 0.8, clearcoatRoughness: 0.16, envMapIntensity: 1.35
  });
  const ouro = new THREE.MeshPhysicalMaterial({
    color: 0xC9A75C, metalness: 1.0, roughness: 0.15, envMapIntensity: 1.85
  });
  const ouroEscuro = new THREE.MeshPhysicalMaterial({
    color: 0x8A6E33, metalness: 1.0, roughness: 0.34, envMapIntensity: 1.2
  });

  /* --- peças: modeladas em pé, deitadas depois --- */
  const pecas = new THREE.Group();

  /* corpo de madeira da cabeça */
  pecas.add(new THREE.Mesh(torneado([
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
    pecas.add(capitel);
  });

  /* Contas: o raio ondula com o ângulo e incha no meio da faixa.
     Sai uma peça só — 30 esferas soltas seriam 30 chamadas de desenho. */
  function faixaDeContas(centro, altura, raio, contas, relevo, material) {
    const y0 = centro - altura / 2;
    const y1 = centro + altura / 2;
    const chaves = [{ y: y0, rx: raio, rz: raio }, { y: y1, rx: raio, rz: raio }];
    const g = corpoTorneado(chaves, y0, y1, 22, contas * 4, function (a, y) {
      const t = (y - y0) / (y1 - y0);
      return 1 + relevo * Math.sin(a * contas) * Math.sin(Math.PI * t);
    }, {});
    return new THREE.Mesh(g, material);
  }
  [0.676, -0.676].forEach((y) => {
    pecas.add(faixaDeContas(y, 0.064, 0.446, 28, 0.052, ouro));
  });

  /* colar central: onde o cabo entra na cabeça */
  pecas.add(new THREE.Mesh(torneado([
    [0.444, -0.150], [0.462, -0.132], [0.464, -0.104], [0.448, -0.086],
    [0.448, 0.086], [0.464, 0.104], [0.462, 0.132], [0.444, 0.150]
  ], 96), ouro));
  pecas.add(faixaDeContas(0, 0.052, 0.450, 34, 0.036, ouroEscuro));

  /* filetes finos: leem como gravação, não como aro */
  [0.400, -0.400].forEach((y) => {
    pecas.add(new THREE.Mesh(torneado([
      [0.436, y - 0.018], [0.450, y - 0.008], [0.450, y + 0.008], [0.436, y + 0.018]
    ], 96), ouroEscuro));
  });

  /* cabo torneado */
  pecas.add(new THREE.Mesh(torneado([
    [0.000, -3.180], [0.116, -3.166], [0.154, -3.124], [0.164, -3.058],
    [0.150, -2.992], [0.140, -2.860], [0.136, -2.620], [0.128, -2.280],
    [0.122, -1.940], [0.124, -1.600], [0.132, -1.320], [0.146, -1.090],
    [0.166, -0.940], [0.180, -0.800], [0.174, -0.660], [0.000, -0.620]
  ], 64), madeira));

  /* virola: a peça de ouro que prende o cabo à cabeça */
  pecas.add(new THREE.Mesh(torneado([
    [0.000, -0.960], [0.152, -0.956], [0.164, -0.930], [0.160, -0.896],
    [0.180, -0.870], [0.184, -0.840], [0.168, -0.816], [0.172, -0.782],
    [0.194, -0.752], [0.200, -0.720], [0.184, -0.692], [0.188, -0.656],
    [0.164, -0.630], [0.000, -0.622]
  ], 72), ouro));

  /* anel do meio do cabo */
  pecas.add(new THREE.Mesh(torneado([
    [0.124, -1.900], [0.146, -1.878], [0.148, -1.832], [0.144, -1.796],
    [0.146, -1.750], [0.126, -1.728]
  ], 64), ouro));
  pecas.add(faixaDeContas(-1.814, 0.046, 0.138, 22, 0.05, ouroEscuro));

  /* pomo torneado na ponta do cabo */
  pecas.add(new THREE.Mesh(torneado([
    [0.000, -3.330], [0.086, -3.324], [0.140, -3.298], [0.172, -3.256],
    [0.182, -3.208], [0.170, -3.164], [0.186, -3.128], [0.174, -3.092],
    [0.144, -3.058], [0.132, -3.022], [0.138, -2.982], [0.118, -2.952],
    [0.000, -2.942]
  ], 72), ouro));

  /* a peça inteira vive centrada: metade cabeça, metade cabo */
  pecas.position.y = 1.185;

  const martelo = new THREE.Group();
  martelo.add(pecas);
  martelo.rotation.z = Math.PI / 2 + 0.15;   /* deitado, cabeça à esquerda */

  const pivo = new THREE.Group();
  pivo.add(martelo);
  cena.add(pivo);

  const baseRot = { x: 0.15, y: -0.40 };
  pivo.rotation.x = baseRot.x;
  pivo.rotation.y = baseRot.y;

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

  const luzFrente = new THREE.DirectionalLight(0xFFF1DC, 1.5);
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
      pivo.rotation.set(baseRot.x, baseRot.y, 0);
    } else {
      pivo.rotation.x = baseRot.x + Math.cos(t * 0.5) * 0.022 - suaveP.y * 0.14;
      pivo.rotation.y = baseRot.y + suaveP.x * 0.30;
      pivo.rotation.z = Math.sin(t * 0.62) * 0.024;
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
   Modelada como escultura, não como boneco de esferas:
   manto, torso e cabeça são um casco contínuo tecido a
   partir de anéis, com as dobras do pano esculpidas no
   próprio raio. Gira no eixo conforme o scroll da página.
   ========================================================= */
function cenaJustica() {
  const canvas = document.getElementById('canvas-justica');
  if (!canvas) return;

  const renderer = criarRenderer(canvas);
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  renderer.toneMappingExposure = 0.96;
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

  /* --- materiais --- */
  const patina = texturaRuido(0.34, 0.94);
  patina.repeat.set(3, 3);

  const bronze = new THREE.MeshStandardMaterial({
    color: 0x8A6333, metalness: 0.93, roughness: 0.52,
    roughnessMap: patina, envMapIntensity: 1.7
  });
  const bronzeEscuro = new THREE.MeshStandardMaterial({
    color: 0x5C4321, metalness: 0.9, roughness: 0.74,
    roughnessMap: patina, envMapIntensity: 1.05
  });
  const patinaEscura = new THREE.MeshStandardMaterial({
    color: 0x3B2C16, metalness: 0.82, roughness: 0.9,
    roughnessMap: patina, envMapIntensity: 0.72
  });
  const pedra = new THREE.MeshStandardMaterial({
    color: 0x272420, metalness: 0.12, roughness: 0.94, roughnessMap: patina
  });

  const estatua = new THREE.Group();

  /* ---------------------------------------------------------
     PEDESTAL — bloco retangular, como o da peça de referência
     --------------------------------------------------------- */
  function bloco(l, a, p, y, material) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(l, a, p), material);
    m.position.y = y;
    return m;
  }
  estatua.add(bloco(2.42, 0.20, 2.02, 0.10, pedra));
  estatua.add(bloco(2.22, 0.09, 1.86, 0.245, bronzeEscuro));
  estatua.add(bloco(2.06, 0.26, 1.74, 0.42, pedra));
  estatua.add(bloco(1.90, 0.07, 1.60, 0.585, bronzeEscuro));

  /* ---------------------------------------------------------
     O MANTO E O TORSO — um casco só, do chão ao pescoço
     --------------------------------------------------------- */
  const perfilCorpo = [
    { y: 0.54, rx: 1.00, rz: 0.83, cx: 0.00, cz: 0.03 },
    { y: 0.78, rx: 0.97, rz: 0.81, cx: 0.00, cz: 0.03 },
    { y: 1.45, rx: 0.90, rz: 0.75, cx: -0.02, cz: 0.02 },
    { y: 2.25, rx: 0.82, rz: 0.68, cx: -0.03, cz: 0.01 },
    { y: 2.95, rx: 0.76, rz: 0.63, cx: -0.02, cz: 0.04 },
    { y: 3.65, rx: 0.70, rz: 0.58, cx: 0.00, cz: 0.05 },
    { y: 4.35, rx: 0.64, rz: 0.53, cx: 0.03, cz: 0.05 },
    { y: 4.85, rx: 0.59, rz: 0.48, cx: 0.05, cz: 0.04 },
    { y: 5.35, rx: 0.50, rz: 0.40, cx: 0.05, cz: 0.03 },
    { y: 5.78, rx: 0.42, rz: 0.335, cx: 0.04, cz: 0.02 },
    { y: 6.15, rx: 0.44, rz: 0.345, cx: 0.02, cz: 0.04 },
    { y: 6.58, rx: 0.50, rz: 0.385, cx: 0.00, cz: 0.06 },
    { y: 6.98, rx: 0.520, rz: 0.360, cx: 0.00, cz: 0.03 },
    { y: 7.18, rx: 0.560, rz: 0.348, cx: 0.00, cz: 0.01 },
    { y: 7.38, rx: 0.528, rz: 0.322, cx: 0.00, cz: 0.00 },
    { y: 7.50, rx: 0.396, rz: 0.258, cx: 0.00, cz: -0.01 },
    { y: 7.59, rx: 0.238, rz: 0.188, cx: 0.00, cz: -0.01 },
    { y: 7.66, rx: 0.152, rz: 0.142, cx: 0.00, cz: -0.01 }
  ];

  /* As dobras do pano: fundas na barra, quase lisas no ombro.
     São elas que fazem a peça parecer esculpida ao girar. */
  function dobras(a, y) {
    const t = Math.max(0, Math.min(1, (y - 0.54) / 7.10));
    const forca = Math.pow(1 - t, 1.25) * 0.88 + 0.12;
    return 1
      + forca * 0.064 * Math.sin(a * 13 + t * 2.4)
      + forca * 0.032 * Math.sin(a * 21 - t * 1.6 + 0.9)
      + forca * 0.013 * Math.sin(a * 33 + 0.4)
      + 0.011 * Math.sin(a * 7 + t * 2.0);
  }

  const geoCorpo = corpoTorneado(perfilCorpo, 0.54, 7.66, 152, 108, dobras,
    { fecharBase: true, fecharTopo: true });

  /* a barra do manto não é um círculo perfeito: sobe e desce com as dobras */
  (function barraIrregular() {
    const pos = geoCorpo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 0.92) continue;
      const q = 1 - Math.max(0, Math.min(1, (y - 0.54) / 0.38));
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      pos.setY(i, y + q * q * 0.062 * Math.sin(a * 13 + 0.6));
    }
    geoCorpo.computeVertexNormals();
  })();
  estatua.add(new THREE.Mesh(geoCorpo, bronze));

  /* ---------------------------------------------------------
     SOBREPOSTO — o pano dobrado sobre a cintura (apoptygma).
     É o detalhe que faz a figura ler como grega e não como sino.
     --------------------------------------------------------- */
  const perfilSobreposto = [
    { y: 4.26, rx: 0.685, rz: 0.575 },
    { y: 4.42, rx: 0.700, rz: 0.585 },
    { y: 4.90, rx: 0.660, rz: 0.545 },
    { y: 5.36, rx: 0.560, rz: 0.450 },
    { y: 5.76, rx: 0.455, rz: 0.365 },
    { y: 5.98, rx: 0.450, rz: 0.360 }
  ];
  const geoSobre = corpoTorneado(perfilSobreposto, 4.26, 5.98, 60, 108, function (a, y) {
    const t = Math.max(0, Math.min(1, (y - 4.26) / 1.72));
    const forca = Math.pow(1 - t, 1.1) * 0.8 + 0.2;
    return 1
      + forca * 0.045 * Math.sin(a * 11 - 1.1)
      + forca * 0.024 * Math.sin(a * 19 + 2.2);
  }, {});
  (function barraSobre() {
    const pos = geoSobre.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 4.62) continue;
      const q = 1 - Math.max(0, Math.min(1, (y - 4.26) / 0.36));
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      pos.setY(i, y + q * q * 0.085 * Math.sin(a * 11 - 1.1));
    }
    geoSobre.computeVertexNormals();
  })();
  estatua.add(new THREE.Mesh(geoSobre, bronze));

  /* cinto */
  const geoCinto = corpoTorneado([
    { y: 5.66, rx: 0.437, rz: 0.352 },
    { y: 5.78, rx: 0.452, rz: 0.365 },
    { y: 5.90, rx: 0.437, rz: 0.352 }
  ], 5.66, 5.90, 12, 96, null, {});
  estatua.add(new THREE.Mesh(geoCinto, bronzeEscuro));

  /* ---------------------------------------------------------
     BRAÇOS — o direito ergue a balança, o esquerdo desce à espada
     --------------------------------------------------------- */
  const bracoErguido = membro(
    [[-0.40, 7.16, 0.04], [-0.76, 7.08, 0.11], [-1.06, 7.00, 0.15],
     [-1.32, 7.28, 0.14], [-1.50, 7.78, 0.11], [-1.60, 8.10, 0.08],
     [-1.62, 8.28, 0.06]],
    [0.158, 0.140, 0.128, 0.134, 0.100, 0.080, 0.076], 26, bronze
  );
  estatua.add(bracoErguido);

  const bracoBaixo = membro(
    [[0.40, 7.16, 0.04], [0.72, 6.82, 0.12], [0.90, 6.42, 0.19],
     [1.02, 6.00, 0.27], [1.10, 5.62, 0.33], [1.13, 5.32, 0.36]],
    [0.158, 0.140, 0.130, 0.112, 0.092, 0.084], 26, bronze
  );
  estatua.add(bracoBaixo);

  /* Ombro vestido: uma calota que costura o tronco ao braço. Um cone
     ao longo do braço deixava a face de baixo na sombra e lia como aba. */
  [[-0.36, 7.16, 0.04], [0.36, 7.16, 0.04]].forEach((c) => {
    const ombro = new THREE.Mesh(new THREE.SphereGeometry(0.205, 36, 26), bronze);
    ombro.scale.set(1.02, 0.90, 0.86);
    ombro.position.set(c[0], c[1], c[2]);
    estatua.add(ombro);
  });

  /* mãos */
  estatua.add(membro(
    [[-1.62, 8.22, 0.07], [-1.64, 8.36, 0.03], [-1.61, 8.46, -0.02]],
    [0.086, 0.104, 0.062], 18, bronze
  ));
  estatua.add(membro(
    [[1.13, 5.36, 0.36], [1.14, 5.24, 0.36], [1.13, 5.12, 0.35]],
    [0.082, 0.102, 0.064], 18, bronze
  ));

  /* ---------------------------------------------------------
     PESCOÇO E CABEÇA — mesmo casco contínuo, com nariz e queixo
     esculpidos no raio. Nada de esfera com toro por cima.
     --------------------------------------------------------- */
  const perfilCabeca = [
    { y: 7.08, rx: 0.170, rz: 0.160, cz: 0.000 },
    { y: 7.35, rx: 0.144, rz: 0.140, cz: 0.008 },
    { y: 7.54, rx: 0.140, rz: 0.146, cz: 0.018 },
    { y: 7.68, rx: 0.172, rz: 0.194, cz: 0.034 },
    { y: 7.79, rx: 0.222, rz: 0.248, cz: 0.030 },
    { y: 7.92, rx: 0.274, rz: 0.302, cz: 0.020 },
    { y: 8.06, rx: 0.308, rz: 0.334, cz: 0.008 },
    { y: 8.22, rx: 0.322, rz: 0.346, cz: -0.004 },
    { y: 8.40, rx: 0.318, rz: 0.340, cz: -0.016 },
    { y: 8.58, rx: 0.292, rz: 0.310, cz: -0.026 },
    { y: 8.74, rx: 0.216, rz: 0.230, cz: -0.030 },
    { y: 8.83, rx: 0.098, rz: 0.104, cz: -0.030 }
  ];

  function rosto(a, y) {
    let d = a - Math.PI / 2;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const frente = Math.exp(-(d * d) / 0.0512);
    const nariz = Math.exp(-Math.pow((y - 7.93) / 0.120, 2)) * frente * 0.135;
    const queixo = Math.exp(-Math.pow((y - 7.73) / 0.075, 2)) * frente * 0.060;
    return 1 + nariz + queixo;
  }

  estatua.add(new THREE.Mesh(
    corpoTorneado(perfilCabeca, 7.08, 8.83, 76, 84, rosto, { fecharTopo: true }),
    bronze
  ));

  /* cabelo: casco maior que o crânio, que recua e some dentro
     da cabeça na altura do rosto — é assim que nasce a linha do cabelo */
  const perfilCabelo = [
    { y: 7.90, rx: 0.318, rz: 0.344, cz: 0.010 },
    { y: 8.14, rx: 0.344, rz: 0.372, cz: -0.002 },
    { y: 8.38, rx: 0.352, rz: 0.376, cz: -0.014 },
    { y: 8.60, rx: 0.326, rz: 0.346, cz: -0.026 },
    { y: 8.77, rx: 0.246, rz: 0.260, cz: -0.030 },
    { y: 8.88, rx: 0.086, rz: 0.092, cz: -0.030 }
  ];
  function cachos(a, y) {
    let d = a - Math.PI / 2;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const frente = Math.exp(-(d * d) / 0.62);
    const ondas = 0.034 * Math.sin(a * 11) * Math.sin(y * 25)
      + 0.019 * Math.sin(a * 17 + 1.2);
    return 1 + ondas - frente * 0.30;
  }
  estatua.add(new THREE.Mesh(
    corpoTorneado(perfilCabelo, 7.90, 8.88, 46, 84, cachos, { fecharTopo: true }),
    bronze
  ));

  /* coque atrás */
  const coque = new THREE.Mesh(new THREE.SphereGeometry(0.155, 30, 22), bronze);
  coque.scale.set(1, 0.86, 0.9);
  coque.position.set(0, 8.36, -0.36);
  estatua.add(coque);

  /* a venda: uma faixa, não um aro flutuando */
  estatua.add(new THREE.Mesh(corpoTorneado([
    { y: 7.93, rx: 0.302, rz: 0.330, cz: 0.014 },
    { y: 8.00, rx: 0.322, rz: 0.348, cz: 0.010 },
    { y: 8.14, rx: 0.330, rz: 0.354, cz: 0.002 },
    { y: 8.21, rx: 0.318, rz: 0.342, cz: -0.004 }
  ], 7.93, 8.21, 16, 84, null, {}), patinaEscura));

  /* pontas da venda caindo pela nuca */
  [-1, 1].forEach((lado) => {
    estatua.add(membro(
      [[lado * 0.07, 8.12, -0.32], [lado * 0.13, 7.86, -0.42], [lado * 0.17, 7.56, -0.44]],
      [0.046, 0.036, 0.020], 12, patinaEscura
    ));
  });

  /* ---------------------------------------------------------
     A BALANÇA
     --------------------------------------------------------- */
  const balanca = new THREE.Group();
  balanca.position.set(-1.62, 8.32, 0.05);

  balanca.add(barra(new THREE.Vector3(0, -0.06, 0), new THREE.Vector3(0, 0.50, 0), 0.028, bronze, 14));
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.062, 22, 16), bronze);
  finial.position.y = 0.58;
  balanca.add(finial);

  const viga = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.62, 14), bronze);
  viga.rotation.z = Math.PI / 2;
  viga.position.y = 0.46;
  balanca.add(viga);

  const pratoGeo = torneado([
    [0, -0.080], [0.094, -0.076], [0.172, -0.058], [0.232, -0.028],
    [0.266, 0.010], [0.272, 0.032], [0.263, 0.030], [0.226, -0.006], [0, -0.060]
  ], 52);

  [-0.81, 0.81].forEach((x) => {
    const ponta = new THREE.Vector3(x, 0.46, 0);
    const tampa = new THREE.Mesh(new THREE.SphereGeometry(0.040, 18, 14), bronze);
    tampa.position.copy(ponta);
    balanca.add(tampa);

    const prato = new THREE.Mesh(pratoGeo, bronze);
    prato.position.set(x, -0.36, 0);
    balanca.add(prato);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      balanca.add(barra(
        ponta,
        new THREE.Vector3(x + Math.cos(a) * 0.242, -0.338, Math.sin(a) * 0.242),
        0.0068, bronzeEscuro, 6
      ));
    }
  });
  balanca.rotation.z = -0.035;
  estatua.add(balanca);

  /* ---------------------------------------------------------
     A ESPADA — apontada para baixo, afastada do manto
     --------------------------------------------------------- */
  const espada = new THREE.Group();
  espada.position.set(1.13, 5.22, 0.36);
  espada.rotation.set(0.10, 0, -0.165);

  const pomo = new THREE.Mesh(new THREE.SphereGeometry(0.072, 22, 16), bronze);
  pomo.position.y = 0.30;
  espada.add(pomo);

  const punho = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.36, 18), bronzeEscuro);
  punho.position.y = 0.10;
  espada.add(punho);

  const guarda = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.68, 16), bronze);
  guarda.rotation.z = Math.PI / 2;
  guarda.position.y = -0.10;
  espada.add(guarda);
  [-0.34, 0.34].forEach((x) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), bronze);
    p.position.set(x, -0.10, 0);
    espada.add(p);
  });

  const forma = new THREE.Shape();
  forma.moveTo(-0.100, 0);
  forma.lineTo(0.100, 0);
  forma.lineTo(0.100, -3.24);
  forma.lineTo(0, -3.66);
  forma.lineTo(-0.100, -3.24);
  forma.closePath();
  const laminaGeo = new THREE.ExtrudeGeometry(forma, {
    depth: 0.048, bevelEnabled: true, bevelThickness: 0.018,
    bevelSize: 0.017, bevelSegments: 2
  });
  laminaGeo.translate(0, 0, -0.024);
  const lamina = new THREE.Mesh(laminaGeo, bronze);
  lamina.position.y = -0.14;
  espada.add(lamina);
  estatua.add(espada);

  /* ---------------------------------------------------------
     MONTAGEM E GIRO
     --------------------------------------------------------- */
  const eixo = new THREE.Group();
  eixo.add(estatua);
  cena.add(eixo);

  /* sombra de contato no chão do pedestal */
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({
      map: texturaMancha([[0, 'rgba(0,0,0,.55)'], [0.30, 'rgba(0,0,0,.24)'], [1, 'rgba(0,0,0,0)']]),
      transparent: true, depthWrite: false, opacity: 0
    })
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.012;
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
     O GIRO VEM DO SCROLL — para um lado descendo, para o
     outro subindo. Como é lido da posição (e não da direção),
     voltar a página desfaz o giro exatamente.
     --------------------------------------------------------- */
  const ALTURA_ALVO = 10.0;
  const LARGURA_ALVO = 5.0;
  const TG = Math.tan((26 * Math.PI / 180) / 2);

  /* O giro sai da POSIÇÃO do scroll, não da direção: descendo vira para
     um lado, subindo desfaz exatamente o mesmo caminho. A âncora deixa a
     peça de frente quando a seção está no meio da tela. */
  let giro = -0.40;
  let giroAlvo = -0.40;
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
    giroAlvo = -0.40 + (y - ancora) * GIRO_POR_PIXEL;
  }
  function remedir() { medirAncora(); lerScroll(); giro = giroAlvo; }

  window.addEventListener('scroll', lerScroll, { passive: true });
  window.addEventListener('resize', remedir, { passive: true });
  window.addEventListener('load', remedir);
  remedir();

  let visivel = false;
  quandoVisivel(canvas, (v) => { visivel = v; });

  const inicio = performance.now();

  function quadro() {
    requestAnimationFrame(quadro);
    if (!visivel) return;

    const t = (performance.now() - inicio) / 1000;

    if (REDUZIDO) {
      eixo.rotation.y = -0.34;
    } else {
      giro += (giroAlvo - giro) * 0.075;
      /* respiro mínimo: parada, a peça não fica congelada */
      eixo.rotation.y = giro + Math.sin(t * 0.42) * 0.014;
      eixo.rotation.x = Math.sin(t * 0.31) * 0.007;
    }

    /* a distância sai do enquadramento, não da proporção: a peça tem
       9 unidades de altura e até 4,4 de largura com a balança de lado */
    const distancia = Math.max(
      ALTURA_ALVO / (2 * TG),
      (LARGURA_ALVO / Math.max(camera.aspect, 0.30)) / (2 * TG)
    );
    camera.position.z += (distancia - camera.position.z) * 0.2;
    camera.position.y = 4.40;
    camera.lookAt(0, 4.80, 0);

    /* a iluminação acompanha a virada da página para o claro */
    const luz = typeof window.__luz === 'number' ? window.__luz : 1;
    cena.environmentIntensity = 0.16 + 1.12 * luz;
    ambiente.intensity = 0.10 + 0.40 * luz;
    chave.intensity = 0.42 + 2.35 * luz;
    preencher.intensity = 0.10 + 0.82 * luz;
    contorno.intensity = 2.6 - 0.6 * luz;
    sombra.material.opacity = 0.42 * luz;

    const entrada = Math.min((performance.now() - inicio) / 1500, 1);
    eixo.scale.setScalar(0.95 + 0.05 * (1 - Math.pow(1 - entrada, 3)));

    renderer.render(cena, camera);
  }

  ajustar();
  camera.position.set(0, 4.40, ALTURA_ALVO / (2 * TG));
  camera.lookAt(0, 4.80, 0);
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
