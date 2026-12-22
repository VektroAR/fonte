/*
  LA PORTADA: el logo de Fonte, con la O como ventana.
  Deslizar mueve "avance" de 0 a 1: la O crece hasta que se pasa a través de ella y queda la pared de fotos.

  Por qué es liviana en cualquier celular:
  - Todo se dibuja en un solo canvas. No hay capas de HTML apiladas ni recortes que recalcular.
  - Las fotos se achican una sola vez al tamaño justo, fuera del hilo principal.
  - En movimiento se dibuja con menos resolución (no se nota) y al frenar se redibuja nítida.
  - Cuando solo cambia la foto de la O, se redibuja solo la O.
*/
const Portada = (() => {
  "use strict";
  const raiz = document.documentElement, $ = (id) => document.getElementById(id);
  const suave = raiz.classList.contains("suave"); // solo si la persona eligió "Ver sin animaciones"
  const escena = $("escena"), frente = $("frente"), lienzo = $("lienzo"), saludo = $("saludo"), luz = frente.querySelector(".luz");
  const ctx = lienzo.getContext("2d", { alpha: false });
  const limitar = (n, a, b) => Math.min(b, Math.max(a, n));
  const frenar = (n) => 1 - Math.pow(1 - n, 4);
  const mecer = (n) => (n < .5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2);

  const LUCES = {
    dia: { fondo: "#4E0E1C", logo: "#F2EDE5", hueco: "#3C0A15" },
    noche: { fondo: "#12080A", logo: "#FF5341", hueco: "#1F0D11" }
  };
  /* Fotos recortadas para la O: platos altos y enteros, sobre fondo oscuro. Y la pared, que no las repite. */
  const EN_LA_O = ["hamburguesa", "cafe", "pizza", "frappe", "focaccia"];
  const EN_LA_PARED = ["desayuno", "papas", "pizza2", "frescos", "milanesa", "postres", "picada", "lomo", "pastas", "cafeteria", "hamburguesa", "pizza"];

  let geo = null, formas = null, celdas = [], fotos = {}, brillo = null, tibio = false;
  let avance = 0, meta = 0, movio = 0, pedido = 0, ultimo = 0, alQuedar = 0, vuelta = 0;
  let inicio = 0, cambio = 0, prende = 0, barrido = null, entero = true, actual = 0, previa = 0;
  let d = 0, dQuieto = 1, dMueve = 1; // resolución del lienzo: la de ahora, la nítida y la de movimiento

  const modo = () => (raiz.dataset.luz === "noche" ? "noche" : "dia");
  const lienzoDe = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  /* ---------- Medidas ---------- */
  function medir() {
    const W = escena.clientWidth, H = escena.clientHeight, Hv = frente.clientHeight;
    const margen = parseFloat(getComputedStyle(frente).paddingLeft), alto = W / Hv < 1.05;
    const L = alto ? LOGO.apilado : LOGO.corrido;

    // El logo ocupa lo que queda entre el botón de arriba y el saludo de abajo
    const arriba = luz.offsetTop + luz.offsetHeight + 16, libre = saludo.offsetTop - arriba - 28;
    const u = Math.min((W - margen * 2) * (alto ? .94 : .86), 1240, libre * L.w / L.h) / L.w;
    const y0 = arriba + (alto ? 0 : Math.max(0, (libre - L.h * u) / 2));
    const ox = margen + L.o.x * u, oy = y0 + L.o.y * u, a = L.o.giro * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const g = L.o.g * u, ri = L.o.rx * u - g / 2, rj = L.o.ry * u - g / 2;
    const medio = (r1, r2) => [Math.hypot(r1 * ca, r2 * sa), Math.hypot(r2 * ca, r1 * sa)]; // medio ancho y medio alto de la elipse inclinada

    // Cuánto tiene que crecer la O para tapar la esquina más lejana
    let escala = 1;
    for (const [px, py] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      const dx = px - ox, dy = py - oy;
      escala = Math.max(escala, Math.hypot((dx * ca + dy * sa) / ri, (-dx * sa + dy * ca) / rj));
    }

    const sep = 8, w = Math.max(W / (W < 700 ? 2 : W < 1100 ? 3 : 4), L.o.rx * u * 2.5), h = w * 1.25;
    const [bx, by] = medio(ri + g * .4, rj + g * .4), [fx, fy] = medio(ri + g, rj + g), antes = geo;
    geo = { W, H, L, u, ox, oy, a, g, ri, rj, fx: fx + 2, fy: fy + 2, cw: w - sep, ch: h - sep, k0: Math.max(bx * 2 / (w - sep), by * 2 / (h - sep)) * 1.02, ln: Math.log(escala * 1.03), tramo: Hv * .74 };
    formas = { todo: new Path2D(L.d), letras: new Path2D(L.letras) };
    lienzo.style.transformOrigin = `${ox}px ${oy}px`;

    // La cuadrícula de la pared, con una celda centrada detrás de la O
    const izq = Math.ceil((ox - w / 2) / w), arr = Math.ceil((oy - h / 2) / h) + 1;
    const nc = Math.ceil((W - (ox + w / 2)) / w) + izq + 1, nf = Math.ceil((H - (oy + h / 2)) / h) + arr + 2, n = EN_LA_PARED.length;
    celdas = [];
    for (let c = 0; c < nc; c++) for (let f = 0; f < nf; f++) {
      if (c === izq && f === arr) continue;
      const x = ox + (c - izq) * w - geo.cw / 2, y = oy + (f - arr) * h - geo.ch / 2;
      celdas.push({ x, y, dir: (c - izq) % 2 ? -1 : 1, foto: EN_LA_PARED[(((c - izq) + 5 * (f - arr)) % n + n) % n], lejos: Math.hypot(c - izq, f - arr) });
    }
    celdas.sort((p, q) => p.lejos - q.lejos);

    const nitida = Math.min(window.devicePixelRatio || 1, 3), otra = !antes || antes.cw !== geo.cw || nitida !== dQuieto;
    dQuieto = nitida;
    dMueve = Math.min(nitida, dMueve > 1 ? dMueve : 2);
    d = 0;
    brillo = null;
    entero = true;
    if (otra) prepararFotos();
    pedir();
  }
  function resolucion(n) {
    if (d === n) return;
    d = n;
    lienzo.width = Math.round(geo.W * n);
    lienzo.height = Math.round(geo.H * n);
    entero = true;
  }

  /* ---------- Fotos ---------- */
  const imagenes = {};
  function imagenDe(ruta) {
    return imagenes[ruta] || (imagenes[ruta] = new Promise((bien) => {
      const i = new Image();
      i.onload = () => (i.decode ? i.decode().then(() => bien(i), () => bien(i)) : bien(i));
      i.onerror = () => bien(null);
      i.src = ruta;
    }));
  }
  // Devuelve la foto recortada a w x h. createImageBitmap decodifica y achica sin trabar; si no se puede, se hace a mano
  async function recortar(ruta, w, h) {
    if (window.createImageBitmap && location.protocol !== "file:") {
      try {
        const pedida = window.adelantadas && window.adelantadas[ruta]; // la primera ya viene en camino desde el <head>
        if (pedida) delete window.adelantadas[ruta];
        const r = await (pedida || fetch(ruta));
        if (r.ok) return await createImageBitmap(await r.blob(), { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" });
      } catch (e) { /* navegador sin soporte: sigue abajo */ }
    }
    const i = await imagenDe(ruta);
    if (!i) return null;
    const c = lienzoDe(w, h), k = Math.max(w / i.naturalWidth, h / i.naturalHeight);
    c.getContext("2d").drawImage(i, (w - i.naturalWidth * k) / 2, (h - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k);
    return c;
  }
  async function prepararFotos() {
    const v = ++vuelta, w = Math.round(geo.cw * dQuieto), h = Math.round(geo.ch * dQuieto), nuevas = {};
    const enO = EN_LA_O.map((_, i) => "o/" + EN_LA_O[(actual + i) % EN_LA_O.length]);
    const claves = [...new Set([enO[0], ...celdas.map((c) => "chica/" + c.foto), ...enO])];
    const traer = async (clave) => {
      const f = await recortar(`img/${clave}.webp`, w, h);
      if (v !== vuelta) return;
      if (f) fotos[clave] = nuevas[clave] = f;
      entero = true;
      pedir();
    };
    // Primero la de la O. Después la pared, de a cuatro: con poca señal se nota mucho
    await traer(claves.shift());
    await Promise.all([1, 2, 3, 4].map(async () => { while (claves.length && v === vuelta) await traer(claves.shift()); }));
    if (v === vuelta) fotos = nuevas;
  }

  /* ---------- Dibujo ---------- */
  // Lo que ya se dibujó de cada trazo en la entrada: el logo se va descubriendo por ahí, siempre como una sola forma
  function descubierto(t) {
    const v = new Path2D();
    for (const [x1, y1, x2, y2, g, orden] of geo.L.guias) {
      const n = mecer(limitar((t - orden * .055) / .75, 0, 1));
      if (n <= 0) continue;
      const largo = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / largo * g / 2, ny = (x2 - x1) / largo * g / 2, xf = x1 + (x2 - x1) * n, yf = y1 + (y2 - y1) * n;
      v.moveTo(x1 + nx, y1 + ny); v.lineTo(xf + nx, yf + ny); v.lineTo(xf - nx, yf - ny); v.lineTo(x1 - nx, y1 - ny); v.closePath();
    }
    return v;
  }
  const alLogo = (c, k) => { const { u, ox, oy, L } = geo; c.translate(ox, oy); c.scale(u * k, u * k); c.translate(-L.o.x, -L.o.y); };

  // El resplandor del neón se hace una sola vez, en chico, y después solo se pega
  function resplandor() {
    if (brillo) return brillo;
    const s = .5, c = lienzoDe(geo.W * s, geo.H * s), x = c.getContext("2d");
    x.scale(s, s);
    alLogo(x, 1);
    x.fillStyle = LUCES.noche.logo;
    x.shadowColor = "#FF2E1C";
    for (const b of [6, 16, 26]) { x.shadowBlur = b; x.fill(formas.todo); }
    return (brillo = c);
  }
  // El tubo parpadea antes de quedar prendido
  function parpadeo(ahora) {
    if (!prende || suave) return 1;
    const t = ahora - prende;
    if (t > 480) { prende = 0; entero = true; return 1; }
    return t < 0 || (t > 60 && t < 110) || (t > 170 && t < 330) || (t > 390 && t < 460) ? .16 : 1;
  }

  function pintarFotos(p, k, ahora, col) {
    const { W, H, ox, oy, cw, ch, k0 } = geo, corre = suave ? 0 : p * H * .05;
    // Mientras la O es chica solo se ven las celdas que toca
    const alcance = p >= .999 ? 1e9 : Math.max(geo.ri, geo.rj) * k + geo.g * k;
    if (alcance > cw * .45) {
      for (const c of celdas) {
        const y = c.y + corre * c.dir;
        if (c.x > W || y > H || c.x + cw < 0 || y + ch < 0 || c.x > ox + alcance || c.x + cw < ox - alcance || y > oy + alcance || y + ch < oy - alcance) continue;
        const f = fotos["chica/" + c.foto], x1 = Math.round(c.x * d) / d, y1 = Math.round(y * d) / d;
        if (f) ctx.drawImage(f, x1, y1, cw, ch);
        else { ctx.fillStyle = col.hueco; ctx.fillRect(x1, y1, cw, ch); }
      }
    }
    // La del centro empieza del tamaño de la O, para que el plato se vea entero, y crece con ella
    const s = suave && p > .25 ? 1 : Math.min(1, k0 * k), w = cw * s, h = ch * s, x = ox - w / 2, y = oy - h / 2 + corre;
    const nueva = fotos["o/" + EN_LA_O[actual]], vieja = fotos["o/" + EN_LA_O[previa]];
    const n = cambio ? limitar((ahora - cambio) / (suave ? 900 : 720), 0, 1) : 1;
    if (!nueva) { ctx.fillStyle = col.hueco; ctx.fillRect(x, y, w, h); return; }
    if (n >= 1 || !vieja) return ctx.drawImage(nueva, x, y, w, h);
    if (suave) {
      const antes = ctx.globalAlpha;
      ctx.drawImage(vieja, x, y, w, h);
      ctx.globalAlpha = antes * n;
      ctx.drawImage(nueva, x, y, w, h);
      ctx.globalAlpha = antes;
    } else {
      const e = frenar(n);
      ctx.drawImage(vieja, x, y - h * e, w, h);
      ctx.drawImage(nueva, x, y + h * (1 - e), w, h);
    }
  }

  function pintarEscena(que, p, ahora) {
    const { W, H, ox, oy, L, a, ln, ri, rj, g } = geo, col = LUCES[que];
    const t = inicio ? (ahora - inicio) / 1000 : 0, k = suave ? 1 : Math.exp(ln * p);
    ctx.globalAlpha = 1;
    ctx.fillStyle = col.fondo;
    ctx.fillRect(0, 0, W, H);
    if (!suave && p >= .999) return pintarFotos(p, k, ahora, col);

    const neon = que === "noche" ? parpadeo(ahora) : 1, abre = suave ? 1 : frenar(limitar(t - .2, 0, 1));
    const ver = suave ? limitar(1 - p * 1.7, 0, 1) * limitar(t / .8, 0, 1) : 1;
    if (que === "noche" && p < .12) {
      ctx.globalAlpha = limitar(1 - p * 9, 0, 1) * abre * neon * ver * .9;
      ctx.drawImage(resplandor(), 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (ver > 0) {
      // Primero lo que se ve por la O, apenas más grande que el hueco; después el logo encima, que tapa el borde
      const de_mas = neon < 1 || ver < 1 ? 0 : g * .4;
      ctx.save();
      ctx.globalAlpha = ver;
      ctx.beginPath();
      ctx.ellipse(ox, oy, (ri + de_mas) * k * abre, (rj + de_mas) * k * abre, a, 0, Math.PI * 2);
      ctx.clip();
      pintarFotos(suave ? 0 : p, k, ahora, col);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = ver * neon;
      ctx.fillStyle = ctx.strokeStyle = col.logo;
      alLogo(ctx, k);
      if (!suave && t < 1.3) {
        if (abre > 0) { ctx.lineWidth = L.o.g * abre; ctx.beginPath(); ctx.ellipse(L.o.x, L.o.y, L.o.rx * abre, L.o.ry * abre, a, 0, Math.PI * 2); ctx.stroke(); }
        ctx.clip(descubierto(t));
        ctx.fill(formas.letras);
      } else ctx.fill(formas.todo);
      ctx.restore();
    }
    if (suave && p > .3) {
      ctx.globalAlpha = limitar((p - .3) / .6, 0, 1);
      pintarFotos(1, 1, ahora, col);
      ctx.globalAlpha = 1;
    }
  }

  function dibujar(ahora) {
    const { W, H, ox, oy, fx, fy } = geo;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (tibio) { tibio = false; ctx.drawImage(resplandor(), 0, 0, 2, 2); } // un punto que la escena tapa enseguida
    ctx.save();
    if (!entero) {
      // Solo cambió la foto de la O. El recorte cae justo entre píxeles: si no, deja una raya donde termina
      const x0 = Math.floor((ox - fx) * d) / d, y0 = Math.floor((oy - fy) * d) / d, x1 = Math.ceil((ox + fx) * d) / d, y1 = Math.ceil((oy + fy) * d) / d;
      ctx.beginPath();
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.clip();
    }
    if (barrido) {
      const n = limitar((ahora - barrido.t0) / 850, 0, 1), { x, y } = barrido, r = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.25 * mecer(n);
      if (n < 1) {
        pintarEscena(barrido.de, avance, ahora);
        ctx.beginPath(); ctx.ellipse(x, y, r * .85, r, 0, 0, Math.PI * 2); ctx.clip();
      } else barrido = null;
    }
    pintarEscena(modo(), avance, ahora);
    ctx.restore();
  }

  /* ---------- Ritmo: si el equipo no llega, se baja la resolución solo mientras se mueve ---------- */
  let ritmo = [], cuadroMedio = 0;
  function medirRitmo(dt) {
    if (dt < 3 || dt > 120) return;
    ritmo.push(dt);
    if (ritmo.length < 36) return;
    const o = ritmo.sort((x, y) => x - y), base = o[5];
    cuadroMedio = o.reduce((s, x) => s + x, 0) / o.length;
    ritmo = [];
    if (cuadroMedio > base * 1.35 && cuadroMedio > 12 && dMueve > 1.25) dMueve = Math.max(1.25, dMueve - .4);
  }

  let textoVisible = -1;
  function cuadro(ahora) {
    pedido = 0;
    const dt = ultimo ? ahora - ultimo : 16;
    ultimo = ahora;
    if (avance !== meta) {
      avance += (meta - avance) * (1 - Math.exp(-dt / 34));
      if (Math.abs(meta - avance) < .0006) avance = meta;
      entero = true;
    }
    const seMueve = avance !== meta || ahora - movio < 190;
    resolucion(seMueve && meta > 0 ? dMueve : dQuieto);

    const t = inicio ? ahora - inicio : 0;
    if (t < 1500 || barrido || prende) entero = true;
    dibujar(ahora);
    entero = false;
    if (cambio && ahora - cambio > 940) cambio = 0;

    const texto = Math.round(limitar(1 - avance * 6, 0, 1) * 100) / 100;
    if (texto !== textoVisible) {
      textoVisible = texto;
      for (const n of [saludo, luz]) { n.style.opacity = texto; n.style.visibility = texto ? "visible" : "hidden"; }
    }
    if (avance !== meta) medirRitmo(dt);
    if (avance !== meta || cambio || prende || barrido || t < 1500) pedir(); else ultimo = 0;
  }
  function pedir() { if (!pedido && geo) pedido = requestAnimationFrame(cuadro); }

  /* ---------- Hacia afuera ---------- */
  function deslizar(y) {
    if (!geo) return;
    const m = limitar(y / geo.tramo, 0, 1);
    if (m === meta) return;
    meta = m;
    movio = performance.now();
    if (Math.abs(meta - avance) > .5) { avance = meta; entero = true; }
    clearTimeout(alQuedar);
    alQuedar = setTimeout(() => { if (d !== dQuieto) { entero = true; pedir(); } }, 210); // al frenar, nítida
    if (y > 4) latidos = 9;
    pedir();
  }
  // Si nadie desliza, la O amaga con abrirse. Lo hace el compositor: no cuesta nada
  let latidos = 0;
  function latir() {
    if (document.hidden || meta > 0 || latidos >= 3 || !lienzo.animate) return;
    latidos++;
    lienzo.animate([{ transform: "scale(1)" }, { transform: "scale(1.13)" }, { transform: "scale(1)" }], { duration: 1250, easing: "cubic-bezier(.45, 0, .3, 1)" });
  }
  function empezar(foto, y) {
    actual = previa = Math.max(0, EN_LA_O.indexOf(foto));
    medir();
    avance = meta = limitar(y / geo.tramo, 0, 1);
    inicio = performance.now();
    if (modo() === "noche") prende = inicio + 700;
    pedir();
    setInterval(() => {
      if (document.hidden || meta > .02) return;
      const que = (actual + 1) % EN_LA_O.length;
      if (!fotos["o/" + EN_LA_O[que]]) return;
      previa = actual; actual = que; cambio = performance.now();
      pedir();
    }, 2600);
    if (!suave) setInterval(latir, 5200);
  }
  // El modo nuevo entra como una elipse que nace en el sol
  function cambiarLuz(boton) {
    const c = boton.getBoundingClientRect(), e = escena.getBoundingClientRect(), t0 = performance.now();
    if (!suave && meta < .5) barrido = { de: modo() === "noche" ? "dia" : "noche", t0, x: c.left - e.left + 28, y: c.top - e.top + c.height / 2 };
    if (modo() === "noche") prende = t0 + 330;
    entero = true;
    pedir();
  }
  let ancho = window.innerWidth, alto = window.innerHeight;
  window.addEventListener("resize", () => {
    // La barra del navegador que aparece y desaparece no cuenta como cambio de tamaño
    if (window.innerWidth === ancho && Math.abs(window.innerHeight - alto) < 140) return;
    ancho = window.innerWidth; alto = window.innerHeight;
    medir();
  });

  // El resplandor del neón se arma cuando no pasa nada, no al tocar "Modo oscuro"
  function precalentar() { if (!geo || meta > 0) return; tibio = entero = true; pedir(); }

  return { empezar, medir, deslizar, cambiarLuz, precalentar, suave, estado: () => ({ nitida: dQuieto, movimiento: dMueve, cuadro: cuadroMedio }) };
})();
