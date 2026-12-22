(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const todos = (sel, donde = document) => [...donde.querySelectorAll(sel)];
  const raiz = document.documentElement;
  const quieto = { matches: raiz.classList.contains("quieto") };
  const limitar = (n, a, b) => Math.min(b, Math.max(a, n));
  const precio = (n) => n.toLocaleString("es-AR", { useGrouping: "always" });
  const llano = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const SVG = "http://www.w3.org/2000/svg";

  function crear(etiqueta, props = {}, ...hijos) {
    const nodo = document.createElement(etiqueta);
    for (const [k, v] of Object.entries(props)) k === "text" ? (nodo.textContent = v) : nodo.setAttribute(k, v);
    nodo.append(...hijos.filter(Boolean));
    return nodo;
  }
  function dibujo(etiqueta, props = {}, ...hijos) {
    const nodo = document.createElementNS(SVG, etiqueta);
    for (const [k, v] of Object.entries(props)) nodo.setAttribute(k, v);
    nodo.append(...hijos);
    return nodo;
  }

  /* ================= Carta ================= */
  const indicePlatos = [];

  function nodoPlato([nombre, valor, detalle], id, conPuntos) {
    const precios = [valor].flat().map((v, c) =>
      crear("span", { class: "precio", style: `--c:${c}` }, crear("span", { text: precio(v) })));
    return crear("li", { class: "plato", ...(id && { id }) },
      crear("div", { class: "fila" },
        crear("h4", { class: "nombre", text: nombre }),
        conPuntos && crear("span", { class: "puntos", "aria-hidden": "true" }), ...precios),
      detalle && crear("p", { class: "detalle", text: detalle }));
  }

  // Tazas dibujadas a escala: chico, jarra, doble y XL
  const TAZAS = [{ w: 20, h: 14 }, { w: 17, h: 24 }, { w: 27, h: 22 }, { w: 30, h: 32 }];
  function nodoTaza(i) {
    const { w, h } = TAZAS[i];
    return dibujo("svg", { class: "taza", width: w + 9, height: h + 2, viewBox: `0 0 ${w + 9} ${h + 2}`, "aria-hidden": "true" },
      dibujo("path", { class: "cafe", fill: "currentColor", d: `M2 ${h * .34}H${w}V${h}H2z` }),
      dibujo("path", { fill: "none", stroke: "currentColor", "stroke-width": 2, d: `M1 0V${h + 1}H${w + 1}V0M${w + 1} ${h * .24}H${w + 8}V${h * .68}H${w + 1}` }));
  }

  function nodoFoto(clave) {
    return crear("figure", { class: "foto", "data-ver": "" },
      crear("img", { src: `img/${clave}.webp`, width: 1280, height: 1120, alt: FOTOS[clave], loading: "lazy", decoding: "async" }));
  }

  // Copia chica y quieta del logo, para el pie
  function llenarMarca(svg) {
    const g = document.querySelector(".logo-h .letras").cloneNode(true);
    g.removeAttribute("class");
    g.append(dibujo("ellipse", { cx: 29.1, cy: 24.1, rx: 12.2, ry: 21.6, transform: "rotate(16.6 29.1 24.1)", "stroke-width": 4.6 }));
    svg.append(g);
  }

  for (const s of CARTA) {
    const partido = s.id === "hamburguesas";
    const titulo = crear("h2", { class: "titulo", "aria-label": partido ? s.nombre : s.lineas.join(" "), "data-ver": "" },
      ...s.lineas.map((linea) => crear("span", { class: "ln", "aria-hidden": "true" },
        ...[...linea].map((letra, i) => crear("span", { style: `--i:${i}`, text: letra })))));

    const cuerpo = crear("div", { class: "cuerpo" });
    const ultimo = s.grupos.map((g) => !g.aparte).lastIndexOf(true);
    s.grupos.forEach((g, gi) => {
      const lista = crear("ul");
      g.platos.forEach((p, pi) => {
        const id = `${s.id}-${gi}-${pi}`;
        const nodo = nodoPlato(p, id, !g.columnas);
        nodo.setAttribute("data-ver", "");
        lista.append(nodo);
        indicePlatos.push({ id, seccion: s, plato: p, busca: llano([s.nombre, g.titulo, p[0], p[2]].join(" ")) });
      });
      // El plato "Fonte" cierra la lista, destacado
      if (s.casa && gi === ultimo) {
        const id = `${s.id}-casa`, p = [`${s.casa[0]} Fonte`, s.casa[1], s.casa[2]];
        const nodo = nodoPlato(p, id, !g.columnas);
        nodo.classList.add("casa");
        nodo.setAttribute("data-ver", "");
        lista.append(nodo);
        indicePlatos.push({ id, seccion: s, plato: p, busca: llano([s.nombre, p[0], p[2]].join(" ")) });
      }
      const dos = g.columnas && g.columnas.length === 2 ? " dos" : "";
      const grupo = crear("div", { class: "grupo" + (g.columnas ? " con-columnas" : "") + dos },
        g.foto && nodoFoto(g.foto),
        g.titulo && crear("h3", { text: g.titulo }),
        g.columnas && crear("div", { class: "columnas" + dos, "data-ver": "" }, crear("span"),
          ...g.columnas.map((c, i) => crear("span", { style: `--c:${i}` }, g.tazas && nodoTaza(i), c))),
        lista);
      if (g.columnas) grupo.style.setProperty("--cols", g.columnas.length);
      cuerpo.append(grupo);
    });

    $("secciones").append(crear("section", { class: "sec", id: s.id },
      crear("div", { class: "lado" }, titulo, s.foto && nodoFoto(s.foto), crear("p", { class: "nota", text: s.nota })), cuerpo));
  }
  llenarMarca(document.querySelector(".pie .marca"));

  // Ancho de cada línea de título en em, para que ocupe la columna justa
  function ajustarTitulos() {
    const lienzo = document.createElement("canvas").getContext("2d");
    lienzo.font = '700 100px Antonio, "Arial Narrow", sans-serif';
    todos(".ln").forEach((ln) => {
      const letras = [...ln.textContent.toUpperCase()];
      const ancho = letras.reduce((t, l) => t + lienzo.measureText(l).width / 100 - .01, 0);
      ln.style.setProperty("--r", (ancho - .04).toFixed(3));
    });
  }

  /* ================= Aparición al deslizar ================= */
  const vigia = new IntersectionObserver((entradas) => {
    let n = 0;
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      e.target.style.setProperty("--n", n++);
      e.target.classList.add("ve");
      vigia.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -7% 0px", threshold: 0 });

  /* ================= Portada: la O que se abre ================= */
  const escena = $("escena"), aro = $("aro"), pared = $("pared"), saludo = $("saludo");
  const brillo = document.querySelector(".brillo"), luzPortada = document.querySelector(".frente .luz");
  const LOGOS = {
    v: { svg: document.querySelector(".logo-v"), x: 180, y: 135, ancho: 442, o: { cx: 374, cy: 294, rx: 81, ry: 142, giro: 18.5, trazo: 30 } },
    h: { svg: document.querySelector(".logo-h"), x: 0, y: 0, ancho: 112, o: { cx: 29.1, cy: 24.1, rx: 12.2, ry: 21.6, giro: 16.6, trazo: 4.6 } }
  };
  const ORDEN = ["hamburguesa", "desayuno", "pizza", "frescos", "papas", "postres", "picada", "cafeteria", "milanesa", "pastas", "focaccia", "pizza2", "lomo"];
  let geo = null, avance = 0, meta = 0, apertura = 0, cuadro = 0, turno = 0;

  function elipse(rx, ry) {
    const { x, y, giro } = geo, a = giro * Math.PI / 180;
    const dx = ry * Math.sin(a), dy = -ry * Math.cos(a), f = (n) => n.toFixed(2);
    const arco = `A${f(rx)} ${f(ry)} ${giro} 1 0`;
    return `path("M${f(x + dx)} ${f(y + dy)}${arco} ${f(x - dx)} ${f(y - dy)}${arco} ${f(x + dx)} ${f(y + dy)}Z")`;
  }

  function medirEscena() {
    const W = escena.clientWidth, H = escena.clientHeight;
    const cual = W / H < 1.05 ? "v" : "h";
    escena.dataset.logo = cual;
    const L = LOGOS[cual], caja = L.svg.getBoundingClientRect(), base = escena.getBoundingClientRect();
    const u = caja.width / L.ancho, o = L.o, a = o.giro * Math.PI / 180;
    const x = caja.left - base.left + (o.cx - L.x) * u, y = caja.top - base.top + (o.cy - L.y) * u;
    const ri = (o.rx - o.trazo / 2) * u, rj = (o.ry - o.trazo / 2) * u;

    // Cuánto debe crecer la O para tapar la esquina más lejana
    let escala = 1;
    for (const [px, py] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      const dx = px - x, dy = py - y;
      escala = Math.max(escala, Math.hypot((dx * Math.cos(a) + dy * Math.sin(a)) / ri, (-dx * Math.sin(a) + dy * Math.cos(a)) / rj));
    }
    const rehacer = !geo || Math.abs(geo.W - W) > 1 || Math.abs(geo.H - H) > 1;
    geo = { W, H, x, y, giro: o.giro, rx: o.rx * u, ry: o.ry * u, trazo: o.trazo * u, ln: Math.log(escala * 1.03), L };
    if (rehacer) { armarPared(); armarBrillo(caja, base); }
    pintar();
  }

  const chica = (clave) => `img/chica/${clave}.webp`;
  const imagen = (n) => crear("img", { src: chica(ORDEN[n % ORDEN.length]), alt: "", decoding: "async" });

  // Fotos en cuadrícula, con una celda centrada justo detrás de la O
  let detras = null, columnas = [], vecinas = [];
  function armarPared() {
    const { W, H, x, y } = geo, sep = 8;
    const w = Math.max(W / (W < 700 ? 2 : W < 1100 ? 3 : 4), geo.rx * 2.5), h = w * 1.25;
    const izq = Math.ceil((x - w / 2) / w), arr = Math.ceil((y - h / 2) / h) + 1;
    const nc = Math.ceil((W - (x + w / 2)) / w) + izq + 1, nf = Math.ceil((H - (y + h / 2)) / h) + arr + 2;
    columnas = [];
    vecinas = [];
    for (let c = 0; c < nc; c++) {
      const col = crear("div", { class: "columna" });
      col.style.cssText = `left:${x - w / 2 + (c - izq) * w}px;width:${w - sep}px`;
      for (let f = 0; f < nf; f++) {
        const centro = c === izq && f === arr;
        const celda = crear("div", { class: "celda" });
        celda.style.cssText = `width:100%;height:${h - sep}px;top:${y - h / 2 + (f - arr) * h}px`;
        const n = (((c - izq) + 5 * (f - arr)) % ORDEN.length + ORDEN.length) % ORDEN.length;
        celda.append(centro ? imagen(turno) : crear("img", { alt: "", decoding: "async" }));
        if (centro) detras = celda; else vecinas.push({ img: celda.firstChild, n });
        col.append(celda);
      }
      columnas.push({ col, dir: (c - izq) % 2 ? -1 : 1 });
    }
    pared.replaceChildren(...columnas.map((c) => c.col));
    // Primero baja la foto que se ve en la O; el resto de la pared espera su turno
    const primera = detras.firstChild;
    primera.fetchPriority = "high";
    primera.decode().catch(() => {}).then(vestirPared);
  }
  function vestirPared() {
    vecinas.forEach((v) => { v.img.src = chica(ORDEN[(v.n + turno) % ORDEN.length]); });
  }

  function armarBrillo(caja, base) {
    const copia = geo.L.svg.cloneNode(true), g = copia.querySelector(".letras"), o = geo.L.o;
    copia.removeAttribute("class");
    g.removeAttribute("class");
    g.removeAttribute("transform");
    g.append(dibujo("ellipse", { cx: o.cx, cy: o.cy, rx: o.rx, ry: o.ry, transform: `rotate(${o.giro} ${o.cx} ${o.cy})`, "stroke-width": o.trazo }));
    copia.style.cssText = `left:${caja.left - base.left}px;top:${caja.top - base.top}px;width:${caja.width}px`;
    brillo.replaceChildren(copia);
  }

  function pintar() {
    if (!geo) return;
    const p = avance, k = Math.exp(geo.ln * p), s = k * apertura;
    const abierta = p >= .999;
    aro.style.visibility = abierta ? "hidden" : "visible";
    if (abierta) pared.style.clipPath = "none";
    else {
      const t = geo.trazo / 2;
      aro.style.clipPath = elipse((geo.rx + t) * s, (geo.ry + t) * s);
      pared.style.clipPath = elipse((geo.rx - t) * s, (geo.ry - t) * s);
    }
    const letras = geo.L.svg.querySelector(".letras"), { cx, cy } = geo.L.o;
    letras.style.visibility = p > .75 ? "hidden" : "visible";
    if (p <= .75) letras.setAttribute("transform", `translate(${cx} ${cy}) scale(${k.toFixed(4)}) translate(${-cx} ${-cy})`);
    for (const n of [saludo, luzPortada]) {
      n.style.opacity = limitar(1 - p * 6, 0, 1);
      n.style.visibility = p > .17 ? "hidden" : "visible";
    }
    brillo.style.opacity = limitar(1 - p * 9, 0, 1) * apertura * .85;
    const corre = Math.min(scrollY / geo.H, 2) * geo.H * .06;
    for (const { col, dir } of columnas) col.style.transform = `translate3d(0, ${(corre * dir).toFixed(1)}px, 0)`;
  }

  function seguir() {
    avance += (meta - avance) * .22;
    if (Math.abs(meta - avance) < .0008) avance = meta;
    pintar();
    cuadro = avance === meta ? 0 : requestAnimationFrame(seguir);
  }
  function alDeslizar() {
    if (quieto.matches || !geo) return;
    if (scrollY > geo.H * 2.4 && avance === 1) return; // la carta ya tapó la portada
    meta = limitar(scrollY / (innerHeight * .85), 0, 1);
    if (Math.abs(meta - avance) > .6) avance = meta;
    if (!cuadro) cuadro = requestAnimationFrame(seguir);
  }

  function abrirO() {
    if (quieto.matches) { apertura = 1; return pintar(); }
    const inicio = performance.now() + 260;
    (function paso(t) {
      const n = limitar((t - inicio) / 1000, 0, 1);
      apertura = 1 - Math.pow(1 - n, 4);
      pintar();
      if (n < 1) requestAnimationFrame(paso);
    })(performance.now());
  }

  // Los platos van pasando por adentro de la O
  function pasarFoto() {
    if (document.hidden || avance > .02 || quieto.matches || !detras) return;
    turno = (turno + 1) % ORDEN.length;
    const celda = detras, nueva = imagen(turno), vieja = celda.lastElementChild;
    nueva.classList.add("entra", "espera");
    const mostrar = () => {
      celda.append(nueva);
      void nueva.offsetWidth;
      nueva.classList.remove("espera");
      setTimeout(() => vieja.remove(), 850);
      vestirPared(); // rota toda la pared: así nunca queda la misma foto al lado
    };
    nueva.decode().then(mostrar, mostrar);
  }

  /* ================= Saludo y luz ================= */
  const hora = Number(raiz.dataset.hora);
  const hola = SALUDOS.find((x) => [hora, hora + 24].some((h) => h >= x.desde && h < x.hasta)) || SALUDOS[1];
  turno = Math.max(0, ORDEN.indexOf(CARTA.find((s) => s.id === hola.va).foto)); // la O arranca con el plato de la hora
  $("saludo-titulo").textContent = hola.titulo;
  $("saludo-texto").textContent = hola.texto;
  $("saludo-enlace").textContent = hola.enlace;
  $("saludo-enlace").href = `#${hola.va}`;
  $("mapa").textContent = LOCAL.direccion;
  $("mapa").href = LOCAL.mapa;
  $("instagram").href = LOCAL.instagram;

  // El sol y la luna están en los extremos de una rueda: al girar media vuelta, uno se pone y la otra sale
  const CIELO = `<svg viewBox="0 0 56 56" aria-hidden="true"><g class="orbita">
    <g class="sol"><path class="rayos" d="M28 5v8M28 43v8M5 28h8M43 28h8M11.700 11.700l5.700 5.700M38.600 38.600l5.700 5.700M11.700 44.300l5.700-5.700M38.600 17.400l5.700-5.700"/><circle cx="28" cy="28" r="9.500"/></g>
    <g transform="rotate(180 28 65)"><circle class="luna" cx="28" cy="28" r="14" mask="url(#mordida)"/>
      <path class="estrella" d="M39 13l1.600 4.400L45 19l-4.400 1.600L39 25l-1.600-4.400L33 19l4.400-1.600z"/>
      <path class="estrella dos" d="M47.500 27l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z"/></g>
  </g></svg>`;
  let giro = raiz.dataset.luz === "noche" ? 180 : 0;
  todos("[data-luz-boton]").forEach((b) => { b.innerHTML = CIELO; });
  raiz.style.setProperty("--giro", giro);

  function rotularLuz() {
    const noche = raiz.dataset.luz === "noche";
    todos("[data-luz-boton]").forEach((b) => b.setAttribute("aria-label", noche ? "Cambiar a modo día" : "Cambiar a modo noche"));
    document.querySelector('meta[name="theme-color"]').content = noche ? "#12080A" : "#4E0E1C";
  }
  function cambiarLuz(boton) {
    const aplicar = () => {
      raiz.style.setProperty("--giro", giro += 180); // siempre hacia adelante, como el día
      raiz.dataset.luz = raiz.dataset.luz === "noche" ? "dia" : "noche";
      try { sessionStorage.setItem("fonte-luz", raiz.dataset.luz); } catch { /* sin memoria no pasa nada */ }
      rotularLuz();
      raiz.classList.remove("prende");
      if (raiz.dataset.luz === "noche") { void raiz.offsetWidth; raiz.classList.add("prende"); }
    };
    if (!document.startViewTransition || quieto.matches) return aplicar();
    const c = boton.getBoundingClientRect(), x = c.left + c.width / 2, y = c.top + c.height / 2;
    document.startViewTransition(aplicar).ready.then(() => raiz.animate(
      { clipPath: [`ellipse(0px 0px at ${x}px ${y}px)`, `ellipse(${innerWidth * 1.5}px ${innerHeight * 1.7}px at ${x}px ${y}px)`] },
      { duration: 800, easing: "cubic-bezier(.7, 0, .15, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  }
  todos("[data-luz-boton]").forEach((b) => b.addEventListener("click", () => cambiarLuz(b)));

  /* ================= Navegación ================= */
  const tira = $("tira"), marca = document.querySelector(".tira-marca");
  const enlaces = new Map(CARTA.map((s) => [s.id, crear("a", { href: `#${s.id}`, text: s.nombre })]));
  tira.querySelector("ul").append(...[...enlaces.values()].map((a) => crear("li", {}, a)));
  const pasos = CARTA.map(() => crear("i"));
  $("avance").append(...pasos);
  let actual;

  function marcar(id) {
    if (id === actual) return;
    actual = id;
    const orden = CARTA.findIndex((s) => s.id === id);
    pasos.forEach((p, i) => p.classList.toggle("paso", i <= orden));
    $("pista").textContent = orden < 0 ? "Elegí una sección" : "Cambiar de sección";
    const nombre = orden < 0 ? "Ver la carta" : CARTA[orden].nombre;
    if ($("donde").textContent !== nombre) {
      $("donde").textContent = nombre;
      if (!quieto.matches) $("donde").animate({ translate: ["0 100%", "0 0"], opacity: [0, 1] }, { duration: 420, easing: "cubic-bezier(.16, 1, .3, 1)" });
    }
    enlaces.forEach((a, k) => (k === id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    const a = enlaces.get(id);
    if (!a) return marca.style.setProperty("--w", 0);
    const x = a.getBoundingClientRect().left - tira.getBoundingClientRect().left + tira.scrollLeft;
    marca.style.setProperty("--x", `${x + 12}px`);
    marca.style.setProperty("--w", (a.offsetWidth - 24) / 100);
    tira.scrollTo({ left: x - (tira.clientWidth - a.offsetWidth) / 2, behavior: quieto.matches ? "auto" : "smooth" });
  }
  const secciones = todos(".sec");
  function ubicar() {
    let id = null;
    for (const s of secciones) { if (s.getBoundingClientRect().top <= innerHeight * .4) id = s.id; else break; }
    marcar(id);
  }

  // Saltos largos: se llega cerca de golpe y el último tramo se desliza
  function ir(destino, centrar) {
    const caja = destino.getBoundingClientRect();
    const y = scrollY + caja.top - (centrar ? Math.max(20, (innerHeight - caja.height) / 2) : 0);
    if (quieto.matches) return scrollTo(0, y);
    if (Math.abs(y - scrollY) > innerHeight * 1.5) scrollTo({ top: y + (y > scrollY ? -1 : 1) * innerHeight * .5, behavior: "instant" });
    requestAnimationFrame(() => scrollTo({ top: y, behavior: "smooth" }));
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    const destino = a && document.getElementById(a.hash.slice(1));
    if (!destino) return;
    e.preventDefault();
    const capa = a.closest("dialog"), esPlato = destino.matches(".plato");
    const saltar = () => {
      ir(destino, esPlato);
      if (esPlato) { destino.classList.remove("senal"); void destino.offsetWidth; destino.classList.add("senal"); }
    };
    if (capa) cerrar(capa, saltar); else saltar();
  });

  /* ================= Índice y búsqueda ================= */
  function abrir(capa) {
    capa.showModal();
    void capa.offsetWidth;
    capa.classList.add("abierta");
  }
  function cerrar(capa, despues) {
    capa.classList.remove("abierta");
    setTimeout(() => { capa.close(); if (despues) despues(); }, quieto.matches ? 0 : capa.id === "indice" ? 420 : 200);
  }
  todos("dialog").forEach((d) => {
    d.addEventListener("cancel", (e) => { e.preventDefault(); cerrar(d); });
    d.querySelector("[data-cerrar]").addEventListener("click", () => cerrar(d));
  });

  $("indice-lista").append(...CARTA.map((s, i) => {
    const minimo = Math.min(...s.grupos.filter((g) => !g.aparte).flatMap((g) => g.platos.flatMap((p) => p[1])));
    const a = crear("a", { href: `#${s.id}` }, crear("span", { text: s.nombre }), crear("small", { text: `desde ${precio(minimo)}` }));
    const ver = () => $("indice-foto").setAttribute("href", chica(s.foto));
    a.addEventListener("pointerenter", ver);
    a.addEventListener("focus", ver);
    return crear("li", { style: `--i:${i}` }, a);
  }));
  $("abrir-indice").addEventListener("click", () => {
    const s = CARTA.find((x) => x.id === actual);
    $("indice-foto").setAttribute("href", chica(s ? s.foto : ORDEN[turno]));
    todos("#indice-lista a").forEach((a) => (a.hash === `#${actual}` ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    abrir($("indice"));
  });

  function resaltar(texto, palabras) {
    const base = llano(texto), marcas = []; // mismo largo que el texto: solo se quitan los acentos
    for (const p of palabras) for (let i = base.indexOf(p); i >= 0; i = base.indexOf(p, i + p.length)) marcas.push([i, i + p.length]);
    marcas.sort((a, b) => a[0] - b[0]);
    const partes = [];
    let fin = 0;
    for (const [a, b] of marcas) {
      if (a < fin) continue;
      partes.push(texto.slice(fin, a), crear("mark", { text: texto.slice(a, b) }));
      fin = b;
    }
    return [...partes, texto.slice(fin)];
  }
  function ideas() {
    return crear("div", { class: "ideas" }, ...["palta", "cheddar", "molleja", "limonada", "queso azul"].map((t) => {
      const b = crear("button", { type: "button", class: "enlace", text: t });
      b.addEventListener("click", () => { $("q").value = t; buscar(); $("q").focus(); });
      return b;
    }));
  }
  function buscar() {
    const palabras = llano($("q").value).split(/\s+/).filter(Boolean), caja = $("resultados");
    if (!palabras.length) {
      $("conteo").textContent = "";
      return caja.replaceChildren(crear("p", { class: "vacio", text: "Probá con" }), ideas());
    }
    const hallados = indicePlatos.filter((x) => palabras.every((p) => x.busca.includes(p)));
    $("conteo").textContent = `${hallados.length} ${hallados.length === 1 ? "resultado" : "resultados"}`;
    if (!hallados.length) return caja.replaceChildren(crear("p", { class: "vacio", text: "Eso no está en la carta. Probá con" }), ideas());

    const nodos = [];
    let previa = null;
    for (const { id, seccion, plato } of hallados) {
      if (seccion !== previa) nodos.push(crear("h3", { text: seccion.nombre }));
      previa = seccion;
      const fila = nodoPlato(plato, null, true);
      fila.querySelector(".nombre").replaceChildren(...resaltar(plato[0], palabras));
      if (plato[2]) fila.querySelector(".detalle").replaceChildren(...resaltar(plato[2], palabras));
      nodos.push(crear("a", { class: "plato ve", href: `#${id}` }, ...fila.childNodes));
    }
    caja.replaceChildren(...nodos);
    $("buscar").scrollTop = 0;
  }
  $("q").addEventListener("input", buscar);
  $("abrir-buscar").addEventListener("click", () => { $("q").value = ""; buscar(); abrir($("buscar")); $("q").focus(); });

  /* ================= Arranque ================= */
  rotularLuz();
  medirEscena();
  let pendiente = 0;
  addEventListener("scroll", () => {
    alDeslizar();
    if (!pendiente) pendiente = requestAnimationFrame(() => { pendiente = 0; ubicar(); });
  }, { passive: true });
  addEventListener("resize", () => { medirEscena(); actual = undefined; ubicar(); });

  const letra = Promise.all(["700 40px Antonio", "600 20px Antonio"].map((f) => document.fonts.load(f)));
  Promise.race([letra, new Promise((r) => setTimeout(r, 1200))]).catch(() => {}).then(() => {
    ajustarTitulos();
    medirEscena();
    if (!quieto.matches) meta = avance = limitar(scrollY / (innerHeight * .85), 0, 1);
    raiz.classList.add("lista");
    if (raiz.dataset.luz === "noche") raiz.classList.add("prende");
    abrirO();
    ubicar();
    todos("[data-ver]").forEach((n) => vigia.observe(n));
    setInterval(pasarFoto, 2100);
    const d = location.hash && document.getElementById(location.hash.slice(1));
    if (d) scrollTo(0, scrollY + d.getBoundingClientRect().top);
  });
  letra.then(() => { ajustarTitulos(); actual = undefined; ubicar(); }).catch(() => {});
})();
