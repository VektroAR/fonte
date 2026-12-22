/*
  LA MESA EN VIVO: dibuja la escena en 3D y la deja girar con el dedo.

  Por qué anda bien en cualquier celular: la luz, las sombras y los rebotes ya vienen calculados (texturas.js), así que acá
  solo se multiplica color por luz y se suman los reflejos. Se dibuja nada más que cuando algo se mueve, y si el equipo no
  llega baja la resolución durante el movimiento; al frenar queda nítido.
*/
const Visor = (() => {
  "use strict";

  const COMUN = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uCielo, uTex, uLuz0, uLuz1, uRef;
uniform vec3 uOjo, uBrillo; uniform vec4 uLamp; uniform vec2 uTam; uniform float uAmbiente, uExpo, uPose, uEscala, uEspejo; uniform int uMat;
out vec4 sal;
const float PI = 3.14159265;
vec3 cielo(vec3 d, float n) {
  vec3 c = textureLod(uCielo, vec2(atan(d.x, -d.z) / PI + .5, acos(clamp(d.y, -1., 1.)) / PI), n).rgb;
  float l = dot(c, vec3(.3, .6, .1));
  return c * (1. + 7. * l * l) * uAmbiente;
}
// El fondo se agranda mucho: una curva suave entre puntos evita que se note la cuadrícula
vec3 cieloSuave(vec3 d) {
  vec2 t = vec2(textureSize(uCielo, 0)), p = vec2(atan(d.x, -d.z) / PI + .5, acos(clamp(d.y, -1., 1.)) / PI) * t - .5, f = fract(p), i = p - f, e = 1. - f;
  vec2 a = e * e * e / 6., b = (4. - 6. * f * f + 3. * f * f * f) / 6., c3 = f * f * f / 6., g0 = a + b, g1 = 1. - g0, h0 = (i - .5 + b / g0) / t, h1 = (i + 1.5 + c3 / g1) / t;
  vec3 c = g0.y * (g0.x * textureLod(uCielo, h0, 0.).rgb + g1.x * textureLod(uCielo, vec2(h1.x, h0.y), 0.).rgb) + g1.y * (g0.x * textureLod(uCielo, vec2(h0.x, h1.y), 0.).rgb + g1.x * textureLod(uCielo, h1, 0.).rgb);
  float l = dot(c, vec3(.3, .6, .1));
  return c * (1. + 7. * l * l) * uAmbiente;
}// El mismo revelado que las fotos del horno: respeta los colores de la marca y comprime solo las luces fuertes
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
vec3 luzDe(vec2 l) { vec3 a = texture(uLuz0, l).rgb, b = texture(uLuz1, l).rgb; return mix(a * a, b * b, uPose) * uEscala; }
void salida(vec3 c, float alto) { sal = uEspejo < 0. ? vec4(sqrt(clamp(c / 4., 0., 1.)), alto / 20.) : vec4(revelar(c), 1.); }`;

  const PIEZA_V = `#version 300 es
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aT; layout(location = 3) in vec2 aL;
uniform mat4 uVP; uniform vec3 uMov; uniform vec2 uGiro; uniform float uEspejo;
out vec3 vP, vN; out vec2 vT, vL;
void main() {
  vP = vec3(aP.x, aP.y * uGiro.x + aP.z * uGiro.y, aP.z * uGiro.x - aP.y * uGiro.y) + uMov;
  vN = vec3(aN.x, aN.y * uGiro.x + aN.z * uGiro.y, aN.z * uGiro.x - aN.y * uGiro.y);
  vT = aT; vL = aL;
  gl_Position = uVP * vec4(vP.x, vP.y * uEspejo, vP.z, 1.);
}`;
  const PIEZA_F = COMUN + `
in vec3 vP, vN; in vec2 vT, vL;
void main() {
  if (uEspejo < 0. && vP.y < 0.) discard;
  vec3 V = normalize(vec3(uOjo.x, uOjo.y * uEspejo, uOjo.z) - vP), N = normalize(vN);
  if (dot(N, V) < 0.) N = -N;
  float nv = max(dot(N, V), .02), rug = .3; bool metal = false;
  vec3 base = vec3(0.), f0 = vec3(.04), emite = vec3(0.), luz = luzDe(vL);
  if (uMat == 0) { base = texture(uTex, vT).rgb * .62; f0 = vec3(.048); rug = .06; }
  else if (uMat == 1) { base = texture(uTex, vT).rgb * .92; rug = .34; }
  else if (uMat == 2) { base = vec3(.78, .75, .7); rug = .6; }
  else if (uMat == 3) { base = texture(uTex, vT).rgb * .9; rug = .4; }
  else if (uMat == 4) { base = vec3(.006); f0 = vec3(0.); }
  else if (uMat == 5) { base = vec3(.80, .775, .73); f0 = vec3(.05); rug = .1; }
  else if (uMat == 6) { base = texture(uTex, vT).rgb * .92; f0 = vec3(.03); rug = .2; }
  else if (uMat == 7) { metal = true; f0 = vec3(.80, .77, .72); rug = .16; }
  else if (uMat == 8) { metal = true; f0 = vec3(.24, .235, .24); rug = .3; }
  else {
    f0 = vec3(.045); rug = .015;
    vec2 cm = (vT - .5) * vec2(7.1, 14.75), medio = vec2(3.33, 7.15), q = abs(cm) - medio + .92;
    float borde = length(max(q, 0.)) - .92, camara = length(cm - vec2(0., -6.72)) - .17, f = fwidth(cm.x) + .004;
    emite = texture(uTex, cm / medio * .5 + .5).rgb * .95 * smoothstep(f, -f, borde) * smoothstep(-f, f, camara);
  }
  vec3 R = reflect(-V, N), F = f0 + (max(vec3(1. - rug), f0) - f0) * pow(1. - nv, 5.);
  // En los filos la normal cambia dentro de un mismo pixel: se ablanda el reflejo para que no titile
  vec3 dx = dFdx(N), dy = dFdy(N);
  float a = min(1., sqrt(pow(rug, 4.) + min(.5 * (dot(dx, dx) + dot(dy, dy)), .2))), n = log2(max(1., 780. * a)), tapado = smoothstep(.0, .42, dot(luz, vec3(.33))) ;
  vec3 brillo = cielo(R, n);
  // La lámpara: dónde cae el reflejo sobre el disco de luz
  if (R.y > .03) {
    float t = (uLamp.y - vP.y) / R.y, s = a * t * 1.7 + .35, d = length(vP.xz + R.xz * t - uLamp.xz) - uLamp.w;
    float e = uLamp.w / (uLamp.w + s);
    brillo += uBrillo * smoothstep(s, -s, d) * e * e;
  }
  // Lo que mira hacia abajo refleja la mesa o el plato que lo sostiene
  if (uMat == 5 || uMat == 7) brillo = mix(brillo, luz * (uMat == 7 ? .55 : .3), smoothstep(.12, -.35, R.y));
  vec3 c = emite + (metal ? vec3(0.) : base * luz * (1. - F)) + brillo * F * tapado;
  salida(c, vP.y);
}`;
  const MESA_F = COMUN + `
in vec3 vP, vN; in vec2 vT, vL;
void main() {
  vec3 V = normalize(uOjo - vP); float F = .048 + .892 * pow(1. - max(V.y, .02), 5.);
  vec2 s = gl_FragCoord.xy / uTam;
  // Cuanto más alto está lo reflejado, más blando se ve
  float h = textureLod(uRef, s, 2.5).a * 20.;
  vec3 r = textureLod(uRef, s, clamp(log2(1. + h * .07), 0., 1.6)).rgb;
  salida(texture(uTex, vT).rgb * .62 * luzDe(vL) * (1. - F) + r * r * 4. * F, 0.);
}`;
  const FONDO_V = `#version 300 es
uniform vec3 uDer, uArr, uAdel; uniform vec2 uTan; out vec3 vD;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  vD = uAdel + uDer * p.x * uTan.x + uArr * p.y * uTan.y;
  gl_Position = vec4(p, .99999, 1.);
}`;
  const FONDO_F = COMUN + `
in vec3 vD;
void main() { vec3 d = normalize(vD); d.y *= uEspejo; salida(uEspejo < 0. ? cielo(d, 0.) : cieloSuave(d), 20.); }`;

  const limitar = (n, a, b) => Math.min(b, Math.max(a, n));
  const mecer = (n) => (n < .5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2);
  const imagen = (src) => new Promise((bien, mal) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => bien(i), () => bien(i)) : bien(i)); i.onerror = mal; i.src = src; });

  async function crear(lienzo, { datos, calma = false }) {
    const gl = lienzo.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("sin WebGL2");
    const T = TEXTURAS, LUZ = [36.5, 32.3, 27], L = Escena.LAMPARA;

    const programa = (v, f) => {
      const p = gl.createProgram();
      for (const [tipo, txt] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p);
      return p;
    };
    const revisar = (p) => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n"));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      gl.useProgram(p);
      ["uTex", "uCielo", "uLuz0", "uLuz1", "uRef"].forEach((n, i) => { if (u[n]) gl.uniform1i(u[n], i); });
      const poner = { uAmbiente: .85, uExpo: 1.1, uEscala: T.escala };
      for (const [k, n] of Object.entries(poner)) if (u[k]) gl.uniform1f(u[k], n);
      if (u.uLamp) gl.uniform4f(u.uLamp, L.x, L.y, L.z, L.radio);
      if (u.uBrillo) gl.uniform3fv(u.uBrillo, LUZ);
      return { p, u };
    };
    const crudos = [programa(PIEZA_V, PIEZA_F), programa(PIEZA_V, MESA_F), programa(FONDO_V, FONDO_F)];

    /* ---------- Imágenes ---------- */
    const fino = gl.getExtension("EXT_texture_filter_anisotropic");
    function textura(img, { color = true, niveles = true, borde = gl.CLAMP_TO_EDGE, t = gl.createTexture() } = {}) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, color ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (niveles) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, niveles ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borde); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borde);
      if (fino && niveles) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(fino.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }
    const claves = ["cielo", "marmol", "madera", "latte", "pantalla", "plato", "mesa0", "mesa1", "cosas0", "cosas1"], im = {};
    await Promise.all([...claves.map(async (k) => { im[k] = await imagen(T[k]); }), Cartel.letras().catch(() => {})]);
    const espejo = { borde: gl.MIRRORED_REPEAT }, plana = { color: false, niveles: false };
    const tx = { cielo: textura(im.cielo, espejo), marmol: textura(im.marmol, espejo), madera: textura(im.madera, espejo), latte: textura(im.latte), pantalla: textura(im.pantalla),
      mesa: [textura(im.mesa0, plana), textura(im.mesa1, plana)], cosas: [textura(im.cosas0, plana), textura(im.cosas1, plana)], arte: gl.createTexture() };
    const hoja = document.createElement("canvas");
    let actual = datos;
    function arte(d) { actual = { ...actual, ...d }; textura(Cartel.lienzo({ ...actual, foto: im.plato }, 10, hoja), { t: tx.arte }); pedir(); }

    /* ---------- Piezas ---------- */
    const fijos = Escena.fijos(), grupos = { mesa: fijos.mesa, cosas: fijos.cosas, cartel: Escena.cartel(), base: Escena.base() };
    const todas = Object.values(grupos).flat();
    Escena.repartirLuz(todas, 1024);
    const nv = todas.reduce((s, m) => s + m.p.length / 3, 0), v = new Float32Array(nv * 10), indices = [];
    let b = 0;
    for (const m of todas) {
      const n = m.p.length / 3;
      for (let i = 0; i < n; i++) { const o = (b + i) * 10; v.set(m.p.slice(i * 3, i * 3 + 3), o); v.set(m.n.slice(i * 3, i * 3 + 3), o + 3); v.set(m.t.slice(i * 2, i * 2 + 2), o + 6); v.set(m.l.slice(i * 2, i * 2 + 2), o + 8); }
      m.desde = indices.length; m.cant = m.i.length;
      for (const i of m.i) indices.push(b + i);
      b += n;
    }
    const vao = gl.createVertexArray(), vacio = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24], [2, 32]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
    const DE_MAT = { [Escena.MAT.mesa]: tx.marmol, [Escena.MAT.cartel]: tx.arte, [Escena.MAT.madera]: tx.madera, [Escena.MAT.cafe]: tx.latte, [Escena.MAT.pantalla]: tx.pantalla };

    /* ---------- Reflejo en el mármol: la escena dada vuelta, a menor resolución ---------- */
    const reflejo = { t: gl.createTexture(), f: gl.createFramebuffer(), r: gl.createRenderbuffer(), w: 0, h: 0 };
    function medirReflejo(w, h) {
      if (reflejo.w === w && reflejo.h === h) return;
      Object.assign(reflejo, { w, h });
      gl.deleteTexture(reflejo.t); reflejo.t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, reflejo.t);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, reflejo.r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, reflejo.f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, reflejo.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, reflejo.r);
    }

    /* ---------- Cámara ---------- */
    const [pPieza, pMesa, pFondo] = crudos.map(revisar);
    const est = { pose: 0, giro: 0, alza: 0, vg: 0, va: 0, tocando: false, viaje: null, vaiven: 0, toco: false };
    const vistaDe = (s) => { const [a, z] = Escena.VISTAS, m = (p, q) => p + (q - p) * s; return { mira: a.mira.map((x, i) => m(x, z.mira[i])), giro: m(a.giro, z.giro), alza: m(a.alza, z.alza), lejos: m(a.lejos, z.lejos), lente: a.lente }; };
    function camara() {
      const q = vistaDe(est.pose), g = (q.giro + est.giro + est.vaiven) * Math.PI / 180, a = limitar(q.alza + est.alza, 9, 86) * Math.PI / 180, asp = lienzo.width / lienzo.height;
      const lejos = q.lejos, atras = [Math.sin(g) * Math.cos(a), Math.sin(a), Math.cos(g) * Math.cos(a)];
      const ojo = q.mira.map((m, i) => m + atras[i] * lejos), der = [Math.cos(g), 0, -Math.sin(g)], arr = [-Math.sin(g) * Math.sin(a), Math.cos(a), -Math.cos(g) * Math.sin(a)];
      // En pantallas angostas se abre el lente hacia arriba y abajo: la mesa siempre entra a lo ancho
      const ty = Math.tan(q.lente * Math.PI / 360) * Math.max(1, .8 / asp), tan = [ty * asp, ty], n = 10, f = 240, dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2], A = (f + n) / (n - f), B = 2 * f * n / (n - f);
      const X = der.map((x) => x / tan[0]), Y = arr.map((x) => x / tan[1]), ex = -dot(X, ojo), ey = -dot(Y, ojo), ez = -dot(atras, ojo);
      const vp = new Float32Array([X[0], Y[0], A * atras[0], -atras[0], X[1], Y[1], A * atras[1], -atras[1], X[2], Y[2], A * atras[2], -atras[2], ex, ey, A * ez + B, -ez]);
      return { ojo, der, arr, adel: atras.map((x) => -x), tan, vp };
    }

    /* ---------- Dibujo ---------- */
    const atar = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
    function pasada(c, espejoY, w, h) {
      const lc = Escena.lugarCartel(est.pose), lb = Escena.lugarBase(est.pose), quieto = { mov: [0, 0, 0], giro: [1, 0] };
      const lugar = { mesa: quieto, cosas: quieto, cartel: { mov: lc.o, giro: [lc.c, lc.n] }, base: { mov: lb, giro: [1, 0] } };
      const comun = ({ p, u }) => { gl.useProgram(p); gl.uniform2f(u.uTam, w, h); gl.uniform1f(u.uEspejo, espejoY); if (u.uPose) gl.uniform1f(u.uPose, est.pose); if (u.uOjo) gl.uniform3fv(u.uOjo, c.ojo); if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, c.vp); };
      gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT);
      atar(1, tx.cielo);
      gl.bindVertexArray(vao);
      comun(pPieza); atar(2, tx.cosas[0]); atar(3, tx.cosas[1]);
      for (const [k, lista] of Object.entries(grupos)) {
        if (k === "base" && est.pose <= 0) continue;
        gl.uniform3fv(pPieza.u.uMov, lugar[k].mov); gl.uniform2fv(pPieza.u.uGiro, lugar[k].giro);
        for (const m of lista) {
          if (m.luz === "mesa" || (espejoY < 0 && k === "mesa")) continue;
          atar(0, DE_MAT[m.mat] || tx.latte); gl.uniform1i(pPieza.u.uMat, m.mat);
          gl.drawElements(gl.TRIANGLES, m.cant, gl.UNSIGNED_INT, m.desde * 4);
        }
      }
      if (espejoY > 0) {
        comun(pMesa); atar(0, tx.marmol); atar(2, tx.mesa[0]); atar(3, tx.mesa[1]); atar(4, reflejo.t);
        gl.uniform3f(pMesa.u.uMov, 0, 0, 0); gl.uniform2f(pMesa.u.uGiro, 1, 0);
        const m = grupos.mesa[0];
        gl.drawElements(gl.TRIANGLES, m.cant, gl.UNSIGNED_INT, m.desde * 4);
      }
      gl.bindVertexArray(vacio);
      comun(pFondo);
      gl.uniform3fv(pFondo.u.uDer, c.der); gl.uniform3fv(pFondo.u.uArr, c.arr); gl.uniform3fv(pFondo.u.uAdel, c.adel); gl.uniform2fv(pFondo.u.uTan, c.tan);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function dibujar(d) {
      const r = lienzo.getBoundingClientRect(), w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d));
      if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
      const c = camara(), rw = Math.ceil(w * .62), rh = Math.ceil(h * .62);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
      medirReflejo(rw, rh);
      atar(4, null); gl.bindFramebuffer(gl.FRAMEBUFFER, reflejo.f); pasada(c, -1, rw, rh);
      atar(4, reflejo.t); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); pasada(c, 1, w, h);
    }

    /* ---------- Movimiento ---------- */
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    let dMueve = Math.min(dpr, 2), pedido = 0, antes = 0, fina = false, activo = true, listo = false, tiempos = [], ritmo = 0, nacio = 0;
    function medirRitmo(dt) {
      if (dt < 3 || dt > 160) return;
      tiempos.push(dt);
      if (tiempos.length < 24) return;
      tiempos.sort((x, y) => x - y); ritmo = tiempos.reduce((s, x) => s + x, 0) / tiempos.length;
      if (ritmo > 25 && dMueve > 1) dMueve = Math.max(1, dMueve - .35);
      tiempos = [];
    }
    function cuadro(t) {
      pedido = 0;
      if (!activo) { antes = 0; return; }
      const dt = antes ? Math.min(60, t - antes) : 16;
      if (antes) medirRitmo(t - antes);
      let sigue = false;
      if (est.viaje) {
        const j = est.viaje; if (!j.t0) j.t0 = t;
        const n = limitar((t - j.t0) / j.ms, 0, 1), k = j.curva(n);
        for (const c of ["pose", "giro", "alza"]) if (c in j.a) est[c] = j.de[c] + (j.a[c] - j.de[c]) * k;
        if (n < 1) sigue = true; else { est.viaje = null; sigue = true; }
      } else if (!est.tocando && (Math.abs(est.vg) > .002 || Math.abs(est.va) > .002)) {
        est.giro += est.vg * dt; est.alza += est.va * dt;
        const f = Math.exp(-dt / 260); est.vg *= f; est.va *= f; sigue = true;
      }
      // Hasta que alguien la toque, la cámara se mece apenas: se nota que es un espacio y no una foto
      if (!est.toco && !est.viaje && nacio && t - nacio < 27000) { const s = Math.max(0, t - nacio) / 1000; est.vaiven = -(6 + 17 * Math.exp(-s / 3.6)) * Math.sin(s * .8) * Math.min(1, s / 1.4) * Math.min(1, (27 - s) / 3); sigue = true; }
      const tope = 78; if (Math.abs(est.giro) > tope) { est.giro = limitar(est.giro, -tope, tope); est.vg = 0; }
      if (sigue || est.tocando) { dibujar(dMueve); fina = false; antes = t; pedir(); }
      else if (!fina) { dibujar(dpr); fina = true; antes = 0; }
    }
    function pedir() { if (!pedido && listo) pedido = requestAnimationFrame(cuadro); }
    function refrescar() { fina = false; pedir(); }
    const viajar = (a, ms, curva = mecer) => { est.viaje = { a, de: { pose: est.pose, giro: est.giro + est.vaiven, alza: est.alza }, ms, curva, t0: 0 }; est.giro += est.vaiven; est.vaiven = 0; est.vg = est.va = 0; refrescar(); };

    let px = 0, py = 0, tp = 0;
    lienzo.addEventListener("pointerdown", (e) => { if (e.button) return; est.tocando = est.toco = true; est.giro += est.vaiven; est.vaiven = 0; est.viaje = est.viaje && "pose" in est.viaje.a ? est.viaje : null; est.vg = est.va = 0; px = e.clientX; py = e.clientY; tp = e.timeStamp; try { lienzo.setPointerCapture(e.pointerId); } catch (x) { /* no hace falta */ } pedir(); });
    lienzo.addEventListener("pointermove", (e) => {
      if (!est.tocando) return;
      const k = 112 / Math.max(320, lienzo.clientWidth), dx = (e.clientX - px) * k, dy = (e.clientY - py) * k * .8, dt = Math.max(4, e.timeStamp - tp);
      px = e.clientX; py = e.clientY; tp = e.timeStamp;
      est.giro -= dx; est.alza += dy;
      const q = vistaDe(est.pose).alza; est.alza = limitar(est.alza, 9 - q, 86 - q);
      est.vg = est.vg * .6 - dx / dt * .4; est.va = est.va * .6 + dy / dt * .4;
      refrescar();
    });
    const soltar = (e) => { if (!est.tocando) return; est.tocando = false; if (e.timeStamp - tp > 80) est.vg = est.va = 0; refrescar(); };
    lienzo.addEventListener("pointerup", soltar); lienzo.addEventListener("pointercancel", soltar);
    if (window.ResizeObserver) new ResizeObserver(refrescar).observe(lienzo); else window.addEventListener("resize", refrescar);

    arte(datos);
    listo = true;
    dibujar(dpr); fina = true;
    return {
      arte, refrescar,
      get estado() { return { ritmo, dMueve, dpr, ...est }; },
      activar(si) { activo = si; antes = 0; if (si) pedir(); },
      presentar() { nacio = performance.now(); refrescar(); },
      pose(n) { est.toco = true; viajar({ pose: n, giro: 0, alza: 0 }, calma ? 1 : 1250); },
      // Para comparar con el horno o sacar una foto: fija la vista y dibuja una vez
      fijar(q, w, h) { est.toco = true; est.viaje = null; est.vaiven = 0; Object.assign(est, { pose: q.pose, giro: q.giro || 0, alza: q.alza || 0 }); if (w) { lienzo.style.width = `${w}px`; lienzo.style.height = `${h}px`; } dibujar(q.d || dpr); fina = true; }
    };
  }
  return { crear };
})();
