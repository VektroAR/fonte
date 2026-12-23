/*
  LA MESA EN VIVO: dibuja la escena en 3D y la deja girar con el dedo.

  Por qué anda fluido en cualquier equipo:
    - La luz, las sombras y los rebotes ya vienen calculados (texturas.js): acá solo se multiplica color por luz y se suman los reflejos.
    - Se dibuja en una tela aparte, de tamaño fijo. Al moverse se usa una parte de la tela y se agranda; al frenar, la tela entera.
      Así la nitidez sube o baja sin rehacer la memoria, que era lo que daba tirones al tocar y al soltar.
    - Antes de aparecer mide cuánto tarda la placa y elige con qué nitidez moverse. Después se corrige sola.
    - Cada material tiene su programa, sin "discard": las placas de celulares y tablets descartan lo tapado antes de pintarlo.
    - Se dibuja nada más que cuando algo se mueve.
*/
const Visor = (() => {
  "use strict";

  const COMUN = `
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uCielo, uTex, uLuz0, uLuz1, uRef;
uniform vec3 uOjo; uniform vec2 uTam; uniform float uAmbiente, uExpo, uPose, uEscala;
out vec4 sal;
const float PI = 3.14159265;
vec3 vivo(vec3 c) { float l = dot(c, vec3(.3, .6, .1)); return c * (1. + 7. * l * l) * uAmbiente; }
vec3 cielo(vec3 d, float n) { return vivo(textureLod(uCielo, vec2(atan(d.x, -d.z) / PI + .5, acos(clamp(d.y, -1., 1.)) / PI), n).rgb); }
// El mismo revelado que las fotos del horno: respeta los colores de la marca y comprime solo las luces fuertes
vec3 revelar(vec3 c) {
  vec2 q = gl_FragCoord.xy / uTam - .5;
  c *= uExpo * (1. - .55 * smoothstep(.25, .95, length(q * vec2(.95, 1.05))));
  float x = min(c.r, min(c.g, c.b)), o = .25 * (x < .08 ? x - 6.25 * x * x : .04);
  c -= o;
  float p = max(c.r, max(c.g, c.b));
  if (p > .76) { float n = 1. - .0576 / (p - .52); c *= n / p; c = mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.)); }
  c = clamp(c, 0., 1.);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  c = mix(c, c * c * (3. - 2. * c), .16);
  return c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
}
// Con el cartel quieto alcanza un mapa de luz; los dos se mezclan solo mientras se para o se acuesta
vec3 luzDe(vec2 l) {
  if (uPose <= 0.) { vec3 a = textureLod(uLuz0, l, 0.).rgb; return a * a * uEscala; }
  if (uPose >= 1.) { vec3 b = textureLod(uLuz1, l, 0.).rgb; return b * b * uEscala; }
  vec3 a = textureLod(uLuz0, l, 0.).rgb, b = textureLod(uLuz1, l, 0.).rgb;
  return mix(a * a, b * b, uPose) * uEscala;
}
#ifdef ESPEJO
void salida(vec3 c, float alto) { sal = vec4(sqrt(clamp(c / 4., 0., 1.)), alto / 20.); }
#else
void salida(vec3 c, float alto) { sal = vec4(revelar(c), 1.); }
#endif`;

  const PIEZA_V = `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aT; layout(location = 3) in vec2 aL;
uniform mat4 uVP; uniform vec3 uMov; uniform vec2 uGiro;
out vec3 vP, vN; out vec2 vT, vL;
void main() {
  vP = vec3(aP.x, aP.y * uGiro.x + aP.z * uGiro.y, aP.z * uGiro.x - aP.y * uGiro.y) + uMov;
  vN = vec3(aN.x, aN.y * uGiro.x + aN.z * uGiro.y, aN.z * uGiro.x - aN.y * uGiro.y);
  vT = aT; vL = aL;
#ifdef ESPEJO
  vP.y = max(vP.y, 0.); // lo que todavía está bajo la mesa no se refleja
  gl_Position = uVP * vec4(vP.x, -vP.y, vP.z, 1.);
#else
  gl_Position = uVP * vec4(vP, 1.);
#endif
}`;
  // uBase: color y si lleva imagen. uF0: reflejo de frente y rugosidad. uExtra: rebote desde abajo y si es metal
  const PIEZA_F = `${COMUN}
uniform vec4 uBase, uF0, uLamp; uniform vec3 uBrillo; uniform vec2 uExtra;
in vec3 vP, vN; in vec2 vT, vL;
void main() {
#ifdef ESPEJO
  vec3 V = normalize(vec3(uOjo.x, -uOjo.y, uOjo.z) - vP), N = normalize(vN);
#else
  vec3 V = normalize(uOjo - vP), N = normalize(vN);
#endif
  if (dot(N, V) < 0.) N = -N;
  vec3 base = uBase.rgb, luz = luzDe(vL), emite = vec3(0.), f0 = uF0.rgb;
#ifdef PANTALLA
  vec2 cm = (vT - .5) * vec2(7.1, 14.75), medio = vec2(3.33, 7.15), q = abs(cm) - medio + .92;
  float borde = length(max(q, 0.)) - .92, camara = length(cm - vec2(0., -6.72)) - .17, f = fwidth(cm.x) + .004;
  emite = texture(uTex, cm / medio * .5 + .5).rgb * .95 * smoothstep(f, -f, borde) * smoothstep(-f, f, camara);
#else
  if (uBase.a > 0.) base *= texture(uTex, vT).rgb;
#endif
  float k = 1. - max(dot(N, V), .02), k2 = k * k, a = uF0.a * uF0.a;
#ifdef CURVA
  // En los filos la normal cambia dentro de un mismo pixel: se ablanda el reflejo para que no titile
  vec3 dx = dFdx(N), dy = dFdy(N);
  a = min(1., sqrt(a * a + min(.5 * (dot(dx, dx) + dot(dy, dy)), .2)));
#endif
  vec3 R = reflect(-V, N), F = f0 + (max(vec3(1. - uF0.a), f0) - f0) * k2 * k2 * k, brillo = cielo(R, log2(max(1., 780. * a)));
  // La lámpara: dónde cae el reflejo sobre el disco de luz
  if (R.y > .03) {
    float t = (uLamp.y - vP.y) / R.y, s = a * t * 1.7 + .35, d = length(vP.xz + R.xz * t - uLamp.xz) - uLamp.w, e = uLamp.w / (uLamp.w + s);
    brillo += uBrillo * smoothstep(s, -s, d) * e * e;
  }
#ifdef CURVA
  // Lo que mira hacia abajo refleja la mesa o el plato que lo sostiene
  if (uExtra.x > 0.) brillo = mix(brillo, luz * uExtra.x, smoothstep(.12, -.35, R.y));
#endif
  salida(emite + base * luz * (1. - F) * (1. - uExtra.y) + brillo * F * smoothstep(0., .42, dot(luz, vec3(.33))), vP.y);
}`;
  const MESA_F = `${COMUN}
uniform float uDesvio;
in vec3 vP, vN; in vec2 vT, vL;
void main() {
  float k = 1. - max(normalize(uOjo - vP).y, .02), k2 = k * k, F = .048 + .892 * k2 * k2 * k;
  vec2 s = gl_FragCoord.xy / uTam;
  // Cuanto más alto está lo reflejado, más blando se ve. "uDesvio" compensa el tamaño del reflejo
  float h = textureLod(uRef, s, max(0., 2.5 + uDesvio)).a * 20.;
  vec3 r = textureLod(uRef, s, max(0., clamp(log2(1. + h * .07), 0., 1.6) + uDesvio)).rgb;
  salida(texture(uTex, vT).rgb * .62 * luzDe(vL) * (1. - F) + r * r * 4. * F, 0.);
}`;
  // El fondo es una esfera que envuelve la mesa, con el salón ya suavizado (ALISAR_F)
  const FONDO_V = `
layout(location = 0) in vec3 aP; layout(location = 2) in vec2 aT;
uniform mat4 uVP; uniform vec3 uOjo; out vec2 vT;
void main() {
  vT = aT;
#ifdef ESPEJO
  gl_Position = uVP * vec4(uOjo + vec3(aP.x, -aP.y, aP.z) * 150., 1.);
#else
  gl_Position = uVP * vec4(uOjo + aP * 150., 1.);
#endif
  gl_Position.z = gl_Position.w * .99999;
}`;
  const FONDO_F = `${COMUN}
in vec2 vT;
void main() { vec3 c = texture(uCielo, vT).rgb; salida(vivo(c * c), 20.); }`;

  const TODO_V = `
out vec2 vU;
void main() { vU = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(vU * 2. - 1., 0., 1.); }`;
  // El fondo se agranda mucho: una curva suave entre puntos evita que se note la cuadrícula. Se hace una sola vez, al empezar
  const ALISAR_F = `
precision highp float; precision highp sampler2D;
uniform sampler2D uTela; in vec2 vU; out vec4 sal;
void main() {
  vec2 t = vec2(textureSize(uTela, 0)), p = vU * t - .5, f = fract(p), i = p - f, e = 1. - f;
  vec2 a = e * e * e / 6., b = (4. - 6. * f * f + 3. * f * f * f) / 6., c3 = f * f * f / 6., g0 = a + b, g1 = 1. - g0, h0 = (i - .5 + b / g0) / t, h1 = (i + 1.5 + c3 / g1) / t;
  sal = vec4(sqrt(g0.y * (g0.x * textureLod(uTela, h0, 0.).rgb + g1.x * textureLod(uTela, vec2(h1.x, h0.y), 0.).rgb) + g1.y * (g0.x * textureLod(uTela, vec2(h0.x, h1.y), 0.).rgb + g1.x * textureLod(uTela, h1, 0.).rgb)), 1.);
}`;
  const PASAR_F = `
precision highp float; precision highp sampler2D;
uniform sampler2D uTela; uniform vec4 uParte; in vec2 vU; out vec4 sal;
void main() { sal = vec4(textureLod(uTela, min(vU * uParte.xy, uParte.zw), 0.).rgb, 1.); }`;

  const limitar = (n, a, b) => Math.min(b, Math.max(a, n));
  const mecer = (n) => (n < .5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2);
  const imagen = (src) => new Promise((bien, mal) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => bien(i), () => bien(i)) : bien(i)); i.onerror = mal; i.src = src; });
  const respiro = () => new Promise((bien) => { let ya = false; const f = () => { if (!ya) { ya = true; bien(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  // Cada cuánto refresca la pantalla: 16,7 ms en la mayoría, 8,3 en las de 120, 33 si está ahorrando batería
  const medirPantalla = () => new Promise((bien) => {
    const v = []; let antes = 0;
    const f = (t) => { if (antes) v.push(t - antes); antes = t; if (v.length < 14) requestAnimationFrame(f); else bien(limitar(v.sort((x, y) => x - y)[5], 6.5, 34)); };
    requestAnimationFrame(f); setTimeout(() => bien(16.7), 1200);
  });

  async function crear(lienzo, { datos, calma = false }) {
    const gl = lienzo.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("sin WebGL2");
    const T = TEXTURAS, LUZ = [36.5, 32.3, 27], L = Escena.LAMPARA, M = Escena.MAT;

    /* ---------- Programas: se piden todos juntos y se revisan después, así el navegador los arma en paralelo ---------- */
    const programa = (v, f, ...marcas) => {
      const p = gl.createProgram(), arriba = `#version 300 es\n${marcas.map((m) => `#define ${m}\n`).join("")}`;
      for (const [tipo, txt] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(tipo); gl.shaderSource(s, arriba + txt); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      return p;
    };
    const revisar = (p) => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n"));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      gl.useProgram(p);
      [["uTex", 0], ["uCielo", 1], ["uLuz0", 2], ["uLuz1", 3], ["uRef", 4], ["uTela", 5]].forEach(([n, i]) => { if (u[n]) gl.uniform1i(u[n], i); });
      const poner = { uAmbiente: .85, uExpo: 1.1, uEscala: T.escala };
      for (const [k, n] of Object.entries(poner)) if (u[k]) gl.uniform1f(u[k], n);
      if (u.uLamp) gl.uniform4f(u.uLamp, L.x, L.y, L.z, L.radio);
      if (u.uBrillo) gl.uniform3fv(u.uBrillo, LUZ);
      return { p, u };
    };
    const crudos = [];
    for (const e of [[], ["ESPEJO"]]) for (const c of ["LISA", "CURVA", "PANTALLA"]) crudos.push(programa(PIEZA_V, PIEZA_F, c, ...e));
    crudos.push(programa(PIEZA_V, MESA_F), programa(FONDO_V, FONDO_F), programa(FONDO_V, FONDO_F, "ESPEJO"), programa(TODO_V, ALISAR_F), programa(TODO_V, PASAR_F));

    /* ---------- Imágenes ---------- */
    const atar = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
    const fino = gl.getExtension("EXT_texture_filter_anisotropic");
    function textura(img, { color = true, niveles = true, borde = gl.CLAMP_TO_EDGE, t = gl.createTexture() } = {}) {
      atar(0, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, color ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (niveles) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, niveles ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borde); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borde);
      if (fino && niveles) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(fino.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }
    const claves = ["cielo", "marmol", "madera", "latte", "pantalla", "plato", "mesa0", "mesa1", "cosas0", "cosas1"], im = {};
    const [base] = await Promise.all([medirPantalla(), ...claves.map(async (k) => { im[k] = await imagen(T[k]); }), Cartel.letras().catch(() => {})]);
    const espejado = { borde: gl.MIRRORED_REPEAT }, plana = { color: false, niveles: false }, tx = { arte: gl.createTexture() };
    // De a una por cuadro: subirlas todas juntas frena la página mientras alguien la está bajando
    for (const [k, op] of [["cielo", espejado], ["marmol", espejado], ["madera", espejado], ["latte"], ["pantalla"], ["mesa0", plana], ["mesa1", plana], ["cosas0", plana], ["cosas1", plana]]) { tx[k] = textura(im[k], op); await respiro(); }
    const hoja = document.createElement("canvas");
    let actual = datos;
    function arte(d) { actual = { ...actual, ...d }; textura(Cartel.lienzo({ ...actual, foto: im.plato }, 10, hoja), { t: tx.arte }); refrescar(); }

    /* ---------- Piezas ---------- */
    const fijos = Escena.fijos(), grupos = { mesa: fijos.mesa, cosas: fijos.cosas, cartel: Escena.cartel(), base: Escena.base() };
    const todas = Object.values(grupos).flat();
    Escena.repartirLuz(todas, 1024);
    // La esfera del fondo: dirección y lugar en la imagen del salón
    const cupula = { p: [], n: [], t: [], l: [], i: [] }, CA = 64, CE = 32;
    for (let j = 0; j <= CE; j++) for (let i = 0; i <= CA; i++) {
      const a = (i / CA * 2 - 1) * Math.PI, e = (.5 - j / CE) * Math.PI;
      cupula.p.push(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); cupula.n.push(0, 1, 0); cupula.t.push(a / Math.PI + .5, j / CE); cupula.l.push(0, 0);
      if (i < CA && j < CE) { const q = j * (CA + 1) + i; cupula.i.push(q, q + 1, q + CA + 2, q, q + CA + 2, q + CA + 1); }
    }
    const mallas = [...todas, cupula], nv = mallas.reduce((s, m) => s + m.p.length / 3, 0), v = new Float32Array(nv * 10), indices = [];
    let b = 0;
    for (const m of mallas) {
      const n = m.p.length / 3;
      for (let i = 0; i < n; i++) { const o = (b + i) * 10; v.set(m.p.slice(i * 3, i * 3 + 3), o); v.set(m.n.slice(i * 3, i * 3 + 3), o + 3); v.set(m.t.slice(i * 2, i * 2 + 2), o + 6); v.set(m.l.slice(i * 2, i * 2 + 2), o + 8); }
      m.desde = indices.length * 4; m.cant = m.i.length;
      for (const i of m.i) indices.push(b + i);
      b += n;
    }
    const vao = gl.createVertexArray(), vacio = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24], [2, 32]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);

    // Cada material: qué programa usa, color (y si lleva imagen), reflejo de frente y rugosidad, rebote desde abajo y si es metal
    const MATERIAL = {
      [M.mesa]: { c: 1, b: [.62, .62, .62, 1], f: [.048, .048, .048, .06], e: [0, 0], t: tx.marmol },
      [M.cartel]: { c: 0, b: [.92, .92, .92, 1], f: [.04, .04, .04, .34], e: [0, 0], t: tx.arte },
      [M.canto]: { c: 0, b: [.78, .75, .7, 0], f: [.04, .04, .04, .6], e: [0, 0] },
      [M.madera]: { c: 1, b: [.9, .9, .9, 1], f: [.04, .04, .04, .4], e: [0, 0], t: tx.madera },
      [M.ranura]: { c: 0, b: [.006, .006, .006, 0], f: [0, 0, 0, .3], e: [0, 0] },
      [M.loza]: { c: 1, b: [.8, .775, .73, 0], f: [.05, .05, .05, .1], e: [.3, 0] },
      [M.cafe]: { c: 0, b: [.92, .92, .92, 1], f: [.03, .03, .03, .2], e: [0, 0], t: tx.latte },
      [M.metal]: { c: 1, b: [0, 0, 0, 0], f: [.8, .77, .72, .16], e: [.55, 1] },
      [M.marco]: { c: 1, b: [0, 0, 0, 0], f: [.24, .235, .24, .3], e: [0, 1] },
      [M.pantalla]: { c: 2, b: [0, 0, 0, 0], f: [.045, .045, .045, .015], e: [0, 0], t: tx.pantalla }
    };
    // Todo lo que no es la mesa, ordenado por programa para cambiar lo menos posible
    const piezas = Object.entries(grupos).flatMap(([k, l]) => l.filter((m) => m.luz !== "mesa").map((m) => ({ k, m, mat: MATERIAL[m.mat] }))).sort((p, q) => p.mat.c - q.mat.c);

    /* ---------- Telas ---------- */
    const lado = (t, filtro) => { atar(6, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
    const completa = () => gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    const programas = crudos.map(revisar), [pMesa, pFondo, pFondoE, pAlisar, pPasar] = programas.slice(6), PIEZAS = [programas.slice(0, 3), programas.slice(3, 6)];

    // El salón, suavizado y agrandado una sola vez
    {
      const w = Math.min(2048, im.cielo.naturalWidth * 2), h = Math.min(1024, im.cielo.naturalHeight * 2), f = gl.createFramebuffer();
      tx.fondo = gl.createTexture(); atar(6, tx.fondo); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, w, h); lado(tx.fondo, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx.fondo, 0);
      atar(6, null); atar(5, tx.cielo); gl.bindVertexArray(vacio); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.useProgram(pAlisar.p); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    }

    const tela = { w: 0, h: 0, d: 1, muestras: Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f: gl.createFramebuffer(), f2: gl.createFramebuffer(), c: gl.createRenderbuffer(), z: gl.createRenderbuffer(), t: null };
    const nuevoEspejo = () => ({ f: gl.createFramebuffer(), z: gl.createRenderbuffer(), t: null, w: 0, h: 0, desvio: 0 }), espejos = { quieto: nuevoEspejo(), mueve: nuevoEspejo() };
    const dpr = window.devicePixelRatio || 1;
    let forzada = 0;
    function armarEspejo(e, w, h) {
      if (e.t) gl.deleteTexture(e.t);
      Object.assign(e, { t: gl.createTexture(), w, h });
      atar(6, e.t); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, w, h); lado(e.t, gl.LINEAR_MIPMAP_LINEAR); atar(6, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, e.z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, e.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, e.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, e.z);
    }
    function medir() {
      const r = lienzo.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const d = forzada || Math.min(dpr, 3, Math.sqrt(4.6e6 / (r.width * r.height))), w = Math.round(r.width * d), h = Math.round(r.height * d);
      if (tela.w === w && tela.h === h) return;
      lienzo.width = w; lienzo.height = h; Object.assign(tela, { w, h, d });
      if (tela.t) gl.deleteTexture(tela.t);
      tela.t = gl.createTexture(); atar(6, tela.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); lado(tela.t, gl.LINEAR); atar(6, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tela.f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tela.t, 0);
      for (;;) {
        const n = tela.muestras;
        gl.bindRenderbuffer(gl.RENDERBUFFER, tela.c); if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h);
        gl.bindRenderbuffer(gl.RENDERBUFFER, tela.z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT16, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, tela.f);
        if (n) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, tela.c); else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tela.t, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, tela.z);
        if (completa()) break;
        if (!n) throw new Error("no se pudo armar la tela");
        tela.muestras = 0; // sin bordes suaves, pero anda
      }
      // El reflejo quieto va al 62 % de la tela. El de movimiento tiene su propio tamaño, más chico y siempre igual
      const quieto = .62 * d, mueve = Math.min(quieto, .8);
      armarEspejo(espejos.quieto, Math.ceil(r.width * quieto), Math.ceil(r.height * quieto));
      armarEspejo(espejos.mueve, Math.ceil(r.width * mueve), Math.ceil(r.height * mueve)); espejos.mueve.desvio = Math.log2(mueve / quieto);
      if (!completa()) throw new Error("no se pudo armar el reflejo");
    }

    /* ---------- Cámara ---------- */
    const est = { pose: 0, giro: 0, alza: 0, mg: 0, ma: 0, vg: 0, va: 0, tocando: false, viaje: null, vaiven: 0, toco: false };
    const vistaDe = (s) => { const [a, z] = Escena.VISTAS, m = (p, q) => p + (q - p) * s; return { mira: a.mira.map((x, i) => m(x, z.mira[i])), giro: m(a.giro, z.giro), alza: m(a.alza, z.alza), lejos: m(a.lejos, z.lejos), lente: a.lente }; };
    function camara() {
      const q = vistaDe(est.pose), g = (q.giro + est.giro + est.vaiven) * Math.PI / 180, a = limitar(q.alza + est.alza, 9, 86) * Math.PI / 180, asp = tela.w / tela.h;
      const lejos = q.lejos, atras = [Math.sin(g) * Math.cos(a), Math.sin(a), Math.cos(g) * Math.cos(a)];
      const ojo = q.mira.map((m, i) => m + atras[i] * lejos), der = [Math.cos(g), 0, -Math.sin(g)], arr = [-Math.sin(g) * Math.sin(a), Math.cos(a), -Math.cos(g) * Math.sin(a)];
      // En pantallas angostas se abre el lente hacia arriba y abajo: la mesa siempre entra a lo ancho
      const ty = Math.tan(q.lente * Math.PI / 360) * Math.max(1, .8 / asp), tan = [ty * asp, ty], n = 10, f = 240, dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], A = (f + n) / (n - f), B = 2 * f * n / (n - f);
      const X = der.map((x) => x / tan[0]), Y = arr.map((x) => x / tan[1]), ex = -dot(X, ojo), ey = -dot(Y, ojo), ez = -dot(atras, ojo);
      return { ojo, vp: new Float32Array([X[0], Y[0], A * atras[0], -atras[0], X[1], Y[1], A * atras[1], -atras[1], X[2], Y[2], A * atras[2], -atras[2], ex, ey, A * ez + B, -ez]) };
    }

    /* ---------- Dibujo ---------- */
    const malla = (m) => gl.drawElements(gl.TRIANGLES, m.cant, gl.UNSIGNED_INT, m.desde);
    function pasada(c, reflejo, w, h, espejo) {
      const lc = Escena.lugarCartel(est.pose), lb = Escena.lugarBase(est.pose), quieto = { mov: [0, 0, 0], giro: [1, 0] }, lugar = { cosas: quieto, mesa: quieto, cartel: { mov: lc.o, giro: [lc.c, lc.n] }, base: { mov: lb, giro: [1, 0] } };
      const usar = ({ p, u }) => { gl.useProgram(p); if (u.uTam) gl.uniform2f(u.uTam, w, h); if (u.uPose) gl.uniform1f(u.uPose, est.pose); if (u.uOjo) gl.uniform3fv(u.uOjo, c.ojo); gl.uniformMatrix4fv(u.uVP, false, c.vp); return u; };
      gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      atar(1, tx.cielo); atar(2, tx.cosas0); atar(3, tx.cosas1); gl.bindVertexArray(vao);
      let u = null, puesto = -1;
      for (const { k, m, mat } of piezas) {
        if ((k === "base" && est.pose <= 0) || (reflejo && k === "mesa")) continue;
        if (mat.c !== puesto) { puesto = mat.c; u = usar(PIEZAS[reflejo ? 1 : 0][puesto]); }
        gl.uniform3fv(u.uMov, lugar[k].mov); gl.uniform2fv(u.uGiro, lugar[k].giro);
        if (u.uBase) gl.uniform4fv(u.uBase, mat.b); gl.uniform4fv(u.uF0, mat.f); if (u.uExtra) gl.uniform2fv(u.uExtra, mat.e);
        if (mat.t) atar(0, mat.t);
        malla(m);
      }
      if (!reflejo) {
        u = usar(pMesa); atar(0, tx.marmol); atar(2, tx.mesa0); atar(3, tx.mesa1); atar(4, espejo.t);
        gl.uniform1f(u.uDesvio, espejo.desvio); gl.uniform3f(u.uMov, 0, 0, 0); gl.uniform2f(u.uGiro, 1, 0);
        malla(grupos.mesa[0]);
      }
      atar(1, tx.fondo); usar(reflejo ? pFondoE : pFondo); malla(cupula);
    }
    // "parte" es cuánto de la tela se usa: 1 con todo quieto, menos en movimiento
    function dibujar(parte, espejo) {
      const c = camara(), w = Math.max(2, Math.round(tela.w * parte)), h = Math.max(2, Math.round(tela.h * parte));
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1);
      atar(4, null); atar(5, null); gl.bindFramebuffer(gl.FRAMEBUFFER, espejo.f); pasada(c, true, espejo.w, espejo.h);
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); atar(4, espejo.t); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tela.f); pasada(c, false, w, h, espejo);
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
      if (tela.muestras) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tela.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tela.f2); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.w, tela.h); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(pPasar.p); atar(5, tela.t); gl.uniform4f(pPasar.u.uParte, w / tela.w, h / tela.h, (w - .5) / tela.w, (h - .5) / tela.h); gl.bindVertexArray(vacio); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const quieta = () => dibujar(1, espejos.quieto), enMovimiento = () => dibujar(Math.min(1, nitidez / tela.d), espejos.mueve);

    /* ---------- Con qué nitidez moverse ---------- */
    let nitidez = 1.5, techo = 2, vistos = 0, lentos = 0, buenos = 0, ritmo = 0, placa = 0;
    const punto = new Uint8Array(4), esperar = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, punto); // leer un punto obliga a terminar
    function calibrar() {
      const { pose } = est, prueba = Math.min(1.25, tela.d);
      techo = Math.min(tela.d, 2.25);
      // Primero se estrena todo, también la base de madera: la primera vez siempre tarda más
      est.pose = .5; dibujar(.3, espejos.mueve); est.pose = pose; quieta(); esperar();
      nitidez = prueba; let t = performance.now();
      for (let i = 0; i < 4; i++) { est.giro += .02; enMovimiento(); esperar(); }
      placa = (performance.now() - t) / 4; est.giro -= .08;
      // Más o menos un tercio del trabajo no depende de la nitidez. Se deja casi la mitad del tiempo libre para el resto de la página
      const libre = base * .52, k = (libre / Math.max(.2, placa) - .35) / .65;
      nitidez = limitar(prueba * Math.sqrt(Math.max(0, k)), Math.min(1, techo), techo);
    }
    // Si se pierden cuadros, baja un poco; si sobra tiempo un buen rato, vuelve a subir
    function vigilar(dt) {
      if (dt > 180) return;
      ritmo = ritmo ? ritmo * .92 + dt * .08 : dt; vistos++;
      if (dt > base * 1.45) lentos++; else buenos++;
      if (vistos >= 12) { if (lentos >= 3 && nitidez > .9) { techo = Math.max(1, nitidez * .92); nitidez = Math.max(.9, nitidez * .84); buenos = 0; } vistos = lentos = 0; }
      if (buenos > 100 && nitidez < techo) { nitidez = Math.min(techo, nitidez * 1.07); buenos = 0; }
    }

    /* ---------- Movimiento ---------- */
    let pedido = 0, antes = 0, fina = false, activo = true, listo = false, mostrando = -1, seMovio = 0, scroll = 0;
    const VAIVEN = 15; // segundos que se mece sola al principio
    function cuadro(t) {
      pedido = 0;
      if (!activo) { antes = 0; return; }
      const dt = antes ? Math.min(50, t - antes) : base;
      let sigue = false;
      if (est.viaje) {
        const j = est.viaje; if (!j.t0) j.t0 = t;
        const n = limitar((t - j.t0) / j.ms, 0, 1), k = j.curva(n);
        for (const c of ["pose", "giro", "alza"]) if (c in j.a) est[c] = j.de[c] + (j.a[c] - j.de[c]) * k;
        est.mg = est.giro; est.ma = est.alza; sigue = true; if (n >= 1) est.viaje = null;
      } else {
        if (!est.tocando && (Math.abs(est.vg) > .002 || Math.abs(est.va) > .002)) { est.mg += est.vg * dt; est.ma += est.va * dt; const f = Math.exp(-dt / 260); est.vg *= f; est.va *= f; sigue = true; }
        const tope = 78, q = vistaDe(est.pose).alza; if (Math.abs(est.mg) > tope) { est.mg = limitar(est.mg, -tope, tope); est.vg = 0; } est.ma = limitar(est.ma, 9 - q, 86 - q);
        // La mesa sigue al dedo con una pizca de suavidad: los toques no llegan parejos y así no se nota
        const s = 1 - Math.exp(-dt / 32), dg = est.mg - est.giro, da = est.ma - est.alza;
        if (Math.abs(dg) + Math.abs(da) > .004) { est.giro += dg * s; est.alza += da * s; sigue = true; } else { est.giro = est.mg; est.alza = est.ma; }
      }
      // Hasta que alguien la toque, la cámara se mece apenas: se nota que es un espacio y no una foto. Mientras se baja la página, espera
      if (mostrando >= 0 && !est.toco && !est.viaje && mostrando < VAIVEN) { if (t - scroll < 150) { antes = 0; return pedir(); } mostrando += dt / 1000; const s = mostrando; est.vaiven = -(6 + 17 * Math.exp(-s / 3.6)) * Math.sin(s * .8) * Math.min(1, s / 1.4) * limitar((VAIVEN - s) / 3, 0, 1); sigue = true; }
      if (sigue) { if (antes) vigilar(t - antes); enMovimiento(); fina = false; antes = seMovio = t; pedir(); }
      else if (!fina) { if (t - seMovio < 70) return pedir(); quieta(); fina = true; antes = 0; }
    }
    function pedir() { if (!pedido && listo) pedido = requestAnimationFrame(cuadro); }
    function refrescar() { fina = false; pedir(); }
    const viajar = (a, ms, curva = mecer) => { est.viaje = { a, de: { pose: est.pose, giro: est.giro + est.vaiven, alza: est.alza }, ms, curva, t0: 0 }; est.giro += est.vaiven; est.vaiven = 0; est.vg = est.va = 0; refrescar(); };

    let px = 0, py = 0, tp = 0;
    lienzo.addEventListener("pointerdown", (e) => { if (e.button) return; est.tocando = est.toco = true; est.giro += est.vaiven; est.vaiven = 0; est.viaje = est.viaje && "pose" in est.viaje.a ? est.viaje : null; est.mg = est.giro; est.ma = est.alza; est.vg = est.va = 0; px = e.clientX; py = e.clientY; tp = e.timeStamp; try { lienzo.setPointerCapture(e.pointerId); } catch (x) { /* no hace falta */ } });
    lienzo.addEventListener("pointermove", (e) => {
      if (!est.tocando) return;
      const k = 112 / Math.max(320, lienzo.clientWidth), dx = (e.clientX - px) * k, dy = (e.clientY - py) * k * .8, dt = Math.max(4, e.timeStamp - tp);
      px = e.clientX; py = e.clientY; tp = e.timeStamp;
      est.mg -= dx; est.ma += dy;
      est.vg = est.vg * .6 - dx / dt * .4; est.va = est.va * .6 + dy / dt * .4;
      refrescar();
    });
    const soltar = (e) => { if (!est.tocando) return; est.tocando = false; if (e.timeStamp - tp > 80) est.vg = est.va = 0; refrescar(); };
    lienzo.addEventListener("pointerup", soltar); lienzo.addEventListener("pointercancel", soltar);
    window.addEventListener("scroll", () => { scroll = performance.now(); }, { passive: true });
    const acomodar = () => { if (!listo) return; medir(); quieta(); };
    if (window.ResizeObserver) new ResizeObserver(acomodar).observe(lienzo); else window.addEventListener("resize", acomodar);

    arte(datos);
    medir();
    await respiro();
    calibrar();
    listo = true;
    quieta(); fina = true;
    return {
      arte, refrescar,
      get estado() { return { ritmo, nitidez, placa, base, tela: `${tela.w}x${tela.h}`, muestras: tela.muestras, ...est }; },
      activar(si) { activo = si; antes = 0; if (si) refrescar(); },
      presentar() { mostrando = 0; refrescar(); },
      pose(n) { est.toco = true; viajar({ pose: n, giro: 0, alza: 0 }, calma ? 1 : 1250); },
      // Para comparar con el horno, sacar una foto o medir: fija la vista y dibuja una vez. Con "mueve", como si se estuviera moviendo
      fijar(q, w, h) {
        est.toco = true; est.viaje = null; est.vaiven = 0; Object.assign(est, { pose: q.pose, giro: q.giro || 0, alza: q.alza || 0, mg: q.giro || 0, ma: q.alza || 0 });
        if (w) { lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; }
        forzada = q.d || 0; medir(); if (q.mueve) { nitidez = q.mueve; enMovimiento(); } else quieta(); fina = true;
      }
    };
  }
  return { crear };
})();
