/*
  LA PORTADA: el logo de Fonte, con la O como ventana.
  Se dibuja en un solo canvas en vez de apilar capas de HTML: así anda fluida en celulares modestos y en navegadores viejos.

  Deslizar mueve "avance" de 0 a 1:
    completa → la O crece hasta que se pasa a través de ella y queda la pared de fotos
    suave    → el logo se funde con la pared de fotos, sin zoom (celulares que piden menos movimiento)
*/
const Portada = (() => {
  "use strict";
  const raiz = document.documentElement;
  const escena = document.getElementById("escena"), frente = document.getElementById("frente");
  const lienzo = document.getElementById("lienzo"), saludo = document.getElementById("saludo");
  const luz = frente.querySelector(".luz");
  const ctx = lienzo.getContext("2d", { alpha: false });
  const suave = raiz.classList.contains("suave");
  const limitar = (n, a, b) => Math.min(b, Math.max(a, n));
  const frenar = (n) => 1 - Math.pow(1 - n, 4);

  /* Trazos del logo: [x1, y1, x2, y2, grosor, orden]. "diag" es la diagonal de la N: [x arriba, y, x abajo, y, ancho, orden]. */
  const LOGOS = {
    apilado: {
      x: 180, y: 135, w: 442, h: 645, o: { x: 374, y: 294, rx: 81, ry: 142, giro: 18.5, g: 30 },
      trazos: [[198, 447, 198, 147, 30, 0], [183, 161.5, 313, 161.5, 29, 1], [198, 244, 292, 244, 28, 2], [475, 587, 475, 287, 30, 3], [604, 587, 604, 287, 32, 5],
        [181, 488, 447, 488, 28, 4], [251, 488, 251, 777, 32, 5], [342, 488, 342, 777, 30, 6], [342, 573.5, 430, 573.5, 27, 7], [342, 763, 447, 763, 28, 8]],
      diag: [505.5, 287, 570.5, 587, 34, 4]
    },
    corrido: {
      x: 0, y: 1, w: 112, h: 46, o: { x: 29.1, y: 24.1, rx: 12.2, ry: 21.6, giro: 16.6, g: 4.6 },
      trazos: [[3.5, 46.6, 3.5, 1.5, 5, 0], [1, 3.75, 21, 3.75, 4.5, 1], [1, 16.2, 20, 16.2, 4.5, 2], [47.5, 46.6, 47.5, 1.4, 5, 3], [66.5, 46.6, 66.5, 1.4, 5, 5],
        [70, 3.75, 110.6, 3.75, 4.5, 5], [80.75, 3.75, 80.75, 46.6, 4.7, 6], [94.75, 1.5, 94.75, 46.6, 4.7, 7], [94.75, 16.2, 108, 16.2, 4.5, 8], [94.75, 44.3, 110.4, 44.3, 4.5, 9]],
      diag: [52.5, 1.4, 61.5, 46.6, 5, 4]
    }
  };

  /* Fotos recortadas para la O: platos altos y enteros, sobre fondo oscuro. Y la pared, que no las repite. */
  const EN_LA_O = ["hamburguesa", "cafe", "pizza", "frappe", "focaccia"];
  const EN_LA_PARED = ["desayuno", "papas", "pizza2", "frescos", "milanesa", "postres", "picada", "lomo", "pastas", "cafeteria", "hamburguesa", "pizza"];

  let geo = null, celdas = [], color = {}, brillo = null;
  let avance = 0, meta = 0, scroll = 0, pedido = 0, ultimo = 0, vuelta = 0;
  let inicio = 0, cambio = 0, prende = 0, quieto = 0, latido = 0, latidos = 0;
  let actual = 0, previa = 0;
  const fotos = {};

  const ligero = () => raiz.classList.contains("ligero");
  const lienzoDe = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  function leerColores() {
    const e = getComputedStyle(raiz), v = (n) => e.getPropertyValue(n).trim();
    color = { fondo: v("--escena"), logo: v("--logo"), hueco: v("--hueco") };
  }

  /* ---------- Medidas ---------- */
  function medir() {
    const W = escena.clientWidth, H = escena.clientHeight, Hv = frente.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, ligero() ? 1.5 : 2);
    const margen = parseFloat(getComputedStyle(frente).paddingLeft);
    const L = LOGOS[W / Hv < 1.05 ? "apilado" : "corrido"];

    // El logo ocupa lo que queda entre el botón de arriba y el saludo de abajo
    const arriba = luz.offsetTop + luz.offsetHeight + 16, libre = saludo.offsetTop - arriba - 28;
    const u = Math.min((W - margen * 2) * (L === LOGOS.apilado ? .94 : .86), 1240, libre * L.w / L.h) / L.w;
    const alto = L.h * u, y0 = arriba + (L === LOGOS.apilado ? 0 : Math.max(0, (libre - alto) / 2));
    const ox = margen + (L.o.x - L.x) * u, oy = y0 + (L.o.y - L.y) * u;
    const a = L.o.giro * Math.PI / 180, ri = (L.o.rx - L.o.g / 2) * u, rj = (L.o.ry - L.o.g / 2) * u;

    // Cuánto tiene que crecer la O para tapar la esquina más lejana
    let escala = 1;
    for (const [px, py] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      const dx = px - ox, dy = py - oy;
      escala = Math.max(escala, Math.hypot((dx * Math.cos(a) + dy * Math.sin(a)) / ri, (-dx * Math.sin(a) + dy * Math.cos(a)) / rj));
    }

    const sep = 8, w = Math.max(W / (W < 700 ? 2 : W < 1100 ? 3 : 4), L.o.rx * u * 2.5), h = w * 1.25;
    // Medio ancho y medio alto de la O inclinada: la foto de adentro arranca justo de ese tamaño
    const bx = Math.sqrt((ri * Math.cos(a)) ** 2 + (rj * Math.sin(a)) ** 2), by = Math.sqrt((rj * Math.cos(a)) ** 2 + (ri * Math.sin(a)) ** 2);
    const antes = geo;
    geo = { W, H, d, L, u, ox, oy, a, ri, rj, cw: w - sep, ch: h - sep, k0: Math.max(bx * 2 / (w - sep), by * 2 / (h - sep)) * 1.03, ln: Math.log(escala * 1.03) };
    lienzo.width = Math.round(W * d);
    lienzo.height = Math.round(H * d);

    // La cuadrícula de la pared, con una celda centrada detrás de la O
    const izq = Math.ceil((ox - w / 2) / w), arr = Math.ceil((oy - h / 2) / h) + 1;
    const nc = Math.ceil((W - (ox + w / 2)) / w) + izq + 1, nf = Math.ceil((H - (oy + h / 2)) / h) + arr + 2, n = EN_LA_PARED.length;
    celdas = [];
    for (let c = 0; c < nc; c++) for (let f = 0; f < nf; f++) {
      if (c === izq && f === arr) continue;
      celdas.push({ x: ox + (c - izq) * w - geo.cw / 2, y: oy + (f - arr) * h - geo.ch / 2, dir: (c - izq) % 2 ? -1 : 1, foto: EN_LA_PARED[(((c - izq) + 5 * (f - arr)) % n + n) % n] });
    }
    armarBrillo();
    if (!antes || antes.cw !== geo.cw || antes.d !== geo.d) prepararFotos();
    pedir();
  }

  /* ---------- Fotos: se recortan una vez al tamaño justo, de a una para no trabar ---------- */
  const imagenes = {};
  function cargar(ruta) {
    if (!imagenes[ruta]) {
      imagenes[ruta] = new Promise((bien) => {
        const i = new Image();
        i.onload = () => (i.decode ? i.decode().then(() => bien(i), () => bien(i)) : bien(i));
        i.onerror = () => bien(null);
        i.src = ruta;
      });
    }
    return imagenes[ruta];
  }
  async function prepararFotos() {
    const v = ++vuelta, { cw, ch, d } = geo;
    const orden = EN_LA_O.map((_, i) => "o/" + EN_LA_O[(actual + i) % EN_LA_O.length]);
    const pared = [...new Set(celdas.map((c) => "chica/" + c.foto))];
    for (const clave of [orden[0], ...pared, ...orden.slice(1)]) {
      const i = await cargar(`img/${clave}.webp`);
      if (v !== vuelta) return;
      if (!i) continue;
      const c = lienzoDe(cw * d, ch * d), k = Math.max(c.width / i.naturalWidth, c.height / i.naturalHeight);
      c.getContext("2d").drawImage(i, (c.width - i.naturalWidth * k) / 2, (c.height - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k);
      fotos[clave] = c;
      pedir();
      await new Promise((r) => setTimeout(r, ligero() ? 30 : 0));
    }
  }

  /* ---------- Dibujo ---------- */
  function trazarLogo(c, t) {
    const { trazos, diag } = geo.L;
    c.strokeStyle = c.fillStyle = color.logo;
    const parte = (orden) => { const n = limitar((t - orden * .055) / .7, 0, 1); return n < .5 ? 2 * n * n : 1 - Math.pow(-2 * n + 2, 2) / 2; };
    for (const [x1, y1, x2, y2, g, orden] of trazos) {
      const n = parte(orden);
      if (n <= 0) continue;
      c.lineWidth = g;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 + (x2 - x1) * n, y1 + (y2 - y1) * n); c.stroke();
    }
    const [xa, ya, xb, yb, w, orden] = diag, n = parte(orden);
    if (n > 0) {
      const xf = xa + (xb - xa) * n, yf = ya + (yb - ya) * n;
      c.beginPath(); c.moveTo(xa - w / 2, ya); c.lineTo(xa + w / 2, ya); c.lineTo(xf + w / 2, yf); c.lineTo(xf - w / 2, yf); c.fill();
    }
  }
  function trazarAro(c, k) {
    const { o } = geo.L;
    if (k <= 0) return;
    c.strokeStyle = color.logo;
    c.lineWidth = o.g * k;
    c.beginPath(); c.ellipse(o.x, o.y, o.rx * k, o.ry * k, geo.a, 0, Math.PI * 2); c.stroke();
  }

  // El resplandor del neón se hace una sola vez, en chico, y después solo se pega
  function armarBrillo() {
    brillo = null;
    if (raiz.dataset.luz !== "noche") return;
    const { W, H, u, ox, oy, L } = geo, s = .5, c = lienzoDe(W * s, H * s), x = c.getContext("2d");
    x.setTransform(u * s, 0, 0, u * s, (ox - L.o.x * u) * s, (oy - L.o.y * u) * s);
    x.shadowColor = "#FF2E1C";
    x.shadowBlur = 13;
    trazarLogo(x, 9);
    trazarAro(x, 1);
    brillo = c;
  }
  // El tubo parpadea antes de quedar prendido
  function parpadeo(ahora) {
    if (!prende || suave) return 1;
    const t = ahora - prende;
    if (t > 480) { prende = 0; return 1; }
    return t < 50 || (t > 90 && t < 130) || (t > 190 && t < 350) || (t > 400 && t < 470) ? .18 : 1;
  }

  function pintarFotos(p, k, ahora) {
    const { W, H, ox, oy, cw, ch, k0, d } = geo, corre = suave ? 0 : Math.min(scroll / H, 2) * H * .06;
    // Mientras la O es chica solo se ven las celdas que toca
    const alcance = p >= .999 ? 1e9 : Math.max(geo.ri, geo.rj) * k;
    if (alcance > cw * .4) {
      for (const c of celdas) {
        const y = c.y + corre * c.dir;
        if (c.x > W || y > H || c.x + cw < 0 || y + ch < 0 || c.x > ox + alcance || c.x + cw < ox - alcance || y > oy + alcance || y + ch < oy - alcance) continue;
        const f = fotos["chica/" + c.foto];
        if (f) ctx.drawImage(f, Math.round(c.x * d) / d, Math.round(y * d) / d, cw, ch);
        else { ctx.fillStyle = color.hueco; ctx.fillRect(c.x, y, cw, ch); }
      }
    }
    // La del centro empieza del tamaño de la O, para que el plato se vea entero, y crece con ella
    const s = suave && p > .25 ? 1 : Math.min(1, k0 * k), w = cw * s, h = ch * s, x = ox - w / 2, y = oy - h / 2 + corre;
    const nueva = fotos["o/" + EN_LA_O[actual]], vieja = fotos["o/" + EN_LA_O[previa]];
    let n = cambio ? limitar((ahora - cambio) / (suave ? 900 : 720), 0, 1) : 1;
    if (n >= 1) cambio = 0;
    if (!nueva) { ctx.fillStyle = color.hueco; ctx.fillRect(x, y, w, h); return; }
    if (n < 1 && vieja) {
      if (suave) {
        const antes = ctx.globalAlpha;
        ctx.drawImage(vieja, x, y, w, h);
        ctx.globalAlpha = antes * n;
        ctx.drawImage(nueva, x, y, w, h);
        ctx.globalAlpha = antes;
      } else {
        n = frenar(n);
        ctx.drawImage(vieja, x, y - h * n, w, h);
        ctx.drawImage(nueva, x, y + h * (1 - n), w, h);
      }
    } else ctx.drawImage(nueva, x, y, w, h);
  }

  function dibujar(ahora) {
    if (!geo) return;
    const { W, H, d, u, ox, oy, L, a, ln } = geo;
    const t = inicio ? (ahora - inicio) / 1000 : 0, abre = suave ? 1 : frenar(limitar((t - .2) / 1, 0, 1)), entra = suave ? limitar(t / .8, 0, 1) : 1;
    const p = Math.max(avance, latido), k = suave ? 1 : Math.exp(ln * p), abierta = !suave && p >= .999;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color.fondo;
    ctx.fillRect(0, 0, W, H);

    const luzNeon = parpadeo(ahora), ver = suave ? limitar(1 - p * 1.7, 0, 1) * entra : p > .75 ? 0 : 1;
    if (brillo && p < .5) {
      ctx.globalAlpha = (suave ? ver : limitar(1 - p * 9, 0, 1) * abre) * luzNeon * .9;
      if (ctx.globalAlpha > .01) ctx.drawImage(brillo, 0, 0, W, H);
    }
    if (ver > 0) {
      ctx.globalAlpha = ver * luzNeon;
      ctx.setTransform(d * u * k, 0, 0, d * u * k, d * (ox - L.o.x * u * k), d * (oy - L.o.y * u * k));
      trazarLogo(ctx, suave ? 9 : t);
    }
    if (!abierta && (ver > 0 || !suave)) {
      ctx.globalAlpha = (suave ? ver : 1) * luzNeon;
      ctx.setTransform(d * u * k, 0, 0, d * u * k, d * (ox - L.o.x * u * k), d * (oy - L.o.y * u * k));
      trazarAro(ctx, abre);
    }

    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.globalAlpha = 1;
    if (abierta) return pintarFotos(p, k, ahora);
    if (ver > 0 || !suave) {
      ctx.save();
      ctx.globalAlpha = suave ? ver : 1;
      ctx.beginPath();
      ctx.ellipse(ox, oy, geo.ri * k * abre + .4, geo.rj * k * abre + .4, a, 0, Math.PI * 2);
      ctx.clip();
      pintarFotos(suave ? 0 : p, k, ahora);
      ctx.restore();
    }
    if (suave && p > .3) {
      ctx.globalAlpha = limitar((p - .3) / .6, 0, 1);
      pintarFotos(1, 1, ahora);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- Ritmo: si el equipo no llega, se aliviana solo ---------- */
  let tiempos = [];
  function medirRitmo(dt) {
    if (ligero() || dt <= 0 || dt > 120) return;
    tiempos.push(dt);
    if (tiempos.length < 45) return;
    const medio = tiempos.reduce((s, x) => s + x, 0) / tiempos.length;
    tiempos = [];
    if (medio > 21) { raiz.classList.add("ligero"); medir(); }
  }

  function cuadro(ahora) {
    pedido = 0;
    const dt = ultimo ? ahora - ultimo : 16;
    ultimo = ahora;
    avance += (meta - avance) * (1 - Math.exp(-dt / 50));
    if (Math.abs(meta - avance) < .0008) avance = meta;

    // Si nadie desliza, la O amaga con abrirse
    latido = 0;
    if (quieto && avance === 0) {
      const n = (ahora - quieto) / 1300;
      if (n < 1) latido = .05 * Math.pow(Math.sin(Math.PI * n), 2); else quieto = 0;
    }
    dibujar(ahora);

    const texto = limitar(1 - avance * 6, 0, 1);
    for (const n of [saludo, luz]) { n.style.opacity = texto; n.style.visibility = texto ? "visible" : "hidden"; }

    const sigue = avance !== meta || cambio || prende || quieto || (inicio && ahora - inicio < 1500);
    if (sigue) { medirRitmo(dt); pedir(); } else ultimo = 0;
  }
  function pedir() { if (!pedido) pedido = requestAnimationFrame(cuadro); }

  /* ---------- Hacia afuera ---------- */
  const tramo = () => geo ? frente.clientHeight * .85 : 1;
  function deslizar(y) {
    scroll = y;
    if (!geo || (y > tramo() + geo.H * 1.1 && avance === 1)) return; // la carta ya tapó la portada
    meta = limitar(y / tramo(), 0, 1);
    if (Math.abs(meta - avance) > .6) avance = meta;
    if (y > 4) { quieto = 0; latidos = 9; }
    pedir();
  }
  function empezar(foto) {
    actual = previa = Math.max(0, EN_LA_O.indexOf(foto));
    leerColores();
    medir();
    scroll = window.scrollY;
    avance = meta = limitar(scroll / tramo(), 0, 1);
    inicio = performance.now();
    if (raiz.dataset.luz === "noche") prende = inicio + 300;
    pedir();
    setInterval(() => {
      if (document.hidden || meta > .02) return;
      const que = (actual + 1) % EN_LA_O.length;
      if (!fotos["o/" + EN_LA_O[que]]) return;
      previa = actual; actual = que; cambio = performance.now();
      pedir();
    }, 2600);
    if (!suave) setInterval(() => { if (!document.hidden && meta === 0 && latidos < 3) { latidos++; quieto = performance.now(); pedir(); } }, 5200);
  }
  function cambiarLuz() {
    leerColores();
    armarBrillo();
    if (raiz.dataset.luz === "noche") prende = performance.now();
    dibujar(performance.now());
    pedir();
  }
  let ancho = window.innerWidth, alto = window.innerHeight;
  window.addEventListener("resize", () => {
    // La barra del navegador que aparece y desaparece no cuenta como cambio de tamaño
    if (window.innerWidth === ancho && Math.abs(window.innerHeight - alto) < 140) return;
    ancho = window.innerWidth; alto = window.innerHeight;
    medir();
  });

  return { empezar, medir, deslizar, cambiarLuz, tramo, suave };
})();
