(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const todos = (sel, donde = document) => [...donde.querySelectorAll(sel)];
  const raiz = document.documentElement;
  const suave = raiz.classList.contains("suave");
  const precio = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");
  const llano = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const chica = (clave) => `img/chica/${clave}.webp`;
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
    const precios = [].concat(valor).map((v, c) =>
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
      dibujo("path", { fill: "currentColor", d: `M2 ${h * .34}H${w}V${h}H2z` }),
      dibujo("path", { fill: "none", stroke: "currentColor", "stroke-width": 2, d: `M1 0V${h + 1}H${w + 1}V0M${w + 1} ${h * .24}H${w + 8}V${h * .68}H${w + 1}` }));
  }

  function nodoFoto(clave) {
    return crear("figure", { class: "foto", "data-ver": "" }, crear("div", { class: "marco" }, crear("img", {
      "data-foto": clave, sizes: "(min-width: 960px) 45vw, 100vw", width: 1280, height: 1120, alt: FOTOS[clave], decoding: "async"
    })));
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
      const sumar = (p, id, casa) => {
        const nodo = nodoPlato(p, id, !g.columnas);
        if (casa) nodo.classList.add("casa");
        nodo.setAttribute("data-ver", "");
        lista.append(nodo);
        indicePlatos.push({ id, seccion: s, plato: p, busca: llano([s.nombre, g.titulo, p[0], p[2]].join(" ")) });
      };
      g.platos.forEach((p, pi) => sumar(p, `${s.id}-${gi}-${pi}`));
      // El plato "Fonte" cierra la lista, destacado
      if (s.casa && gi === ultimo) sumar([`${s.casa[0]} Fonte`, s.casa[1], s.casa[2]], `${s.id}-casa`, true);

      const dos = g.columnas && g.columnas.length === 2 ? " dos" : "";
      const grupo = crear("div", { class: "grupo" + (g.columnas ? " con-columnas" : "") + dos },
        g.foto && nodoFoto(g.foto),
        g.titulo && crear("h3", { text: g.titulo }),
        g.columnas && crear("div", { class: "columnas" + dos }, crear("span"), ...g.columnas.map((c, i) => crear("span", {}, g.tazas && nodoTaza(i), c))),
        lista);
      if (g.columnas) grupo.style.setProperty("--cols", g.columnas.length);
      cuerpo.append(grupo);
    });

    $("secciones").append(crear("section", { class: "sec", id: s.id },
      crear("div", { class: "lado" }, titulo, s.foto && nodoFoto(s.foto), crear("p", { class: "nota", text: s.nota })), cuerpo));
  }

  // Cada línea de título ocupa todo el ancho de su columna
  function ajustarTitulos() {
    const lapiz = document.createElement("canvas").getContext("2d");
    lapiz.font = '700 100px Antonio, "Arial Narrow", sans-serif';
    const ancho = document.querySelector(".lado").clientWidth, tope = $("frente").clientHeight * .44;
    todos(".ln").forEach((ln) => {
      const em = [...ln.textContent.toUpperCase()].reduce((t, l) => t + lapiz.measureText(l).width / 100 - .01, 0) - .04;
      ln.style.fontSize = `${Math.min(ancho / em, tope).toFixed(1)}px`;
    });
  }

  /* ================= Aparición al deslizar ================= */
  const vigia = new IntersectionObserver((entradas) => {
    let n = 0;
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      e.target.style.setProperty("--n", Math.min(n++, 6));
      e.target.classList.add("ve");
      vigia.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -6% 0px" });

  // Cada sección pide sus fotos recién cuando está por entrar en pantalla
  const cerca = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      todos("[data-foto]", e.target).forEach((i) => {
        i.srcset = `img/media/${i.dataset.foto}.webp 800w, img/${i.dataset.foto}.webp 1280w`;
        i.src = `img/media/${i.dataset.foto}.webp`;
      });
      cerca.unobserve(e.target);
    }
  }, { rootMargin: "120% 0px 120% 0px" });

  /* ================= Saludo ================= */
  const hora = Number(raiz.dataset.hora);
  const hola = SALUDOS.find((x) => [hora, hora + 24].some((h) => h >= x.desde && h < x.hasta)) || SALUDOS[1];
  $("saludo-titulo").textContent = hola.titulo;
  $("saludo-texto").textContent = hola.texto;
  $("mapa").textContent = LOCAL.direccion;
  $("mapa").href = LOCAL.mapa;
  $("instagram").href = LOCAL.instagram;

  /* ================= Modo oscuro ================= */
  // El sol y la luna están en los extremos de una rueda: al girar media vuelta, uno se pone y la otra sale
  const CIELO = `<span class="cielo"><svg viewBox="0 0 56 56" aria-hidden="true"><g class="orbita">
    <g class="sol"><path class="rayos" d="M28 5v8M28 43v8M5 28h8M43 28h8M11.700 11.700l5.700 5.700M38.600 38.600l5.700 5.700M11.700 44.300l5.700-5.700M38.600 17.400l5.700-5.700"/><circle cx="28" cy="28" r="9.500"/></g>
    <g transform="rotate(180 28 65)"><circle class="luna" cx="28" cy="28" r="14" mask="url(#mordida)"/>
      <path class="estrella" d="M39 13l1.600 4.400L45 19l-4.400 1.600L39 25l-1.600-4.400L33 19l4.400-1.600z"/>
      <path class="estrella dos" d="M47.500 27l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z"/></g>
  </g></svg></span><span class="luz-texto"></span>`;
  let giro = raiz.dataset.luz === "noche" ? 180 : 0;
  todos("[data-luz-boton]").forEach((b) => { b.innerHTML = CIELO; });
  raiz.style.setProperty("--giro", `${giro}deg`);

  function rotularLuz() {
    const noche = raiz.dataset.luz === "noche";
    todos(".luz-texto").forEach((n) => { n.textContent = noche ? "Modo claro" : "Modo oscuro"; });
    document.querySelector('meta[name="theme-color"]').content = noche ? "#12080A" : "#4E0E1C";
  }
  function cambiarLuz(boton) {
    const aplicar = () => {
      giro += 180; // siempre hacia adelante, como el día
      raiz.style.setProperty("--giro", `${giro}deg`);
      raiz.dataset.luz = raiz.dataset.luz === "noche" ? "dia" : "noche";
      try { sessionStorage.setItem("fonte-luz", raiz.dataset.luz); } catch (e) { /* sin memoria no pasa nada */ }
      rotularLuz();
      Portada.cambiarLuz();
    };
    if (!document.startViewTransition || suave || raiz.classList.contains("ligero")) return aplicar();
    const c = boton.getBoundingClientRect(), x = c.left + 28, y = c.top + c.height / 2;
    document.startViewTransition(aplicar).ready.then(() => raiz.animate(
      { clipPath: [`ellipse(0px 0px at ${x}px ${y}px)`, `ellipse(${innerWidth * 1.6}px ${innerHeight * 1.7}px at ${x}px ${y}px)`] },
      { duration: 800, easing: "cubic-bezier(.7, 0, .15, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  }
  todos("[data-luz-boton]").forEach((b) => b.addEventListener("click", () => cambiarLuz(b)));

  /* ================= Dónde estoy ================= */
  const barra = $("barra"), donde = $("donde"), secciones = todos(".sec");
  const enlaces = CARTA.map((s) => crear("a", { href: `#${s.id}`, text: s.nombre }));
  const pasos = CARTA.map(() => crear("i"));
  document.querySelector("#tira ul").append(...enlaces.map((a) => crear("li", {}, a)));
  $("avance").append(...pasos);

  // Las posiciones se miden una vez: al deslizar no se consulta el diseño, que es lo que traba a los celulares lentos
  let topes = [], linea = 0, asoma = 0, actual = -1;
  function medirCarta() {
    const y = window.scrollY;
    secciones.forEach((s) => { s.style.contentVisibility = "visible"; });
    topes = secciones.map((s) => s.getBoundingClientRect().top + y);
    // El navegador dibuja solo las secciones que están cerca de la pantalla. Con el alto exacto, nada salta
    if (!raiz.classList.contains("ligero")) {
      const altos = secciones.map((s) => s.offsetHeight);
      secciones.forEach((s, i) => { s.style.containIntrinsicSize = `auto ${altos[i]}px`; s.style.contentVisibility = "auto"; });
    }
    linea = window.innerHeight * .45;
    asoma = $("carta").getBoundingClientRect().top + y - window.innerHeight * .5;
    ubicar(y);
  }
  function ubicar(y) {
    barra.classList.toggle("a-la-vista", y > asoma);
    let i = topes.length - 1;
    while (i > 0 && topes[i] > y + linea) i--;
    if (i === actual) return;
    pasos.forEach((p, k) => p.classList.toggle("paso", k <= i));
    if (enlaces[actual]) enlaces[actual].removeAttribute("aria-current");
    enlaces[i].setAttribute("aria-current", "true");
    donde.textContent = CARTA[i].nombre;
    if (actual >= 0 && !suave && donde.animate) donde.animate([{ transform: `translateY(${i > actual ? 90 : -90}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.16, 1, .3, 1)" });
    actual = i;
  }

  // Saltos largos: se llega cerca de golpe y el último tramo se desliza
  function ir(destino, centrar) {
    const caja = destino.getBoundingClientRect(), y0 = window.scrollY;
    const y = y0 + caja.top - (centrar ? Math.max(20, (innerHeight - caja.height) / 2) : 0);
    if (suave) return window.scrollTo(0, y);
    if (Math.abs(y - y0) > innerHeight * 2.2) window.scrollTo(0, y + (y > y0 ? -1 : 1) * innerHeight * .5);
    requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "smooth" }));
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    const destino = a && $(a.hash.slice(1));
    if (!destino) return;
    e.preventDefault();
    const capa = a.closest("dialog"), esPlato = destino.classList.contains("plato");
    const saltar = () => {
      ir(destino, esPlato);
      if (esPlato) { destino.classList.remove("senal"); void destino.offsetWidth; destino.classList.add("senal"); }
    };
    if (capa) cerrar(capa, saltar); else saltar();
  });

  /* ================= Secciones y búsqueda ================= */
  function abrir(capa) {
    if (capa.showModal) capa.showModal(); else capa.setAttribute("open", "");
    raiz.classList.add("tapado");
    void capa.offsetWidth;
    capa.classList.add("abierta");
  }
  function cerrar(capa, despues) {
    capa.classList.remove("abierta");
    setTimeout(() => {
      if (capa.close) capa.close(); else capa.removeAttribute("open");
      raiz.classList.remove("tapado");
      if (despues) despues();
    }, suave ? 180 : capa.id === "indice" ? 420 : 200);
  }
  todos("dialog").forEach((d) => {
    d.addEventListener("cancel", (e) => { e.preventDefault(); cerrar(d); });
    d.querySelector("[data-cerrar]").addEventListener("click", () => cerrar(d));
  });

  const enIndice = CARTA.map((s) => {
    const minimo = Math.min(...s.grupos.filter((g) => !g.aparte).flatMap((g) => g.platos.flatMap((p) => p[1])));
    const a = crear("a", { href: `#${s.id}` }, crear("span", { text: s.nombre }), crear("small", { text: `desde ${precio(minimo)}` }));
    const ver = () => $("indice-foto").setAttribute("href", chica(s.foto));
    a.addEventListener("pointerenter", ver);
    a.addEventListener("focus", ver);
    return a;
  });
  $("indice-lista").append(...enIndice.map((a, i) => crear("li", { style: `--i:${i}` }, a)));
  $("abrir-indice").addEventListener("click", () => {
    $("indice-foto").setAttribute("href", chica(CARTA[Math.max(0, actual)].foto));
    enIndice.forEach((a, i) => (i === actual ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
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
    caja.textContent = "";
    if (!palabras.length) {
      $("conteo").textContent = "";
      return caja.append(crear("p", { class: "vacio", text: "Probá con" }), ideas());
    }
    const hallados = indicePlatos.filter((x) => palabras.every((p) => x.busca.includes(p)));
    $("conteo").textContent = `${hallados.length} ${hallados.length === 1 ? "resultado" : "resultados"}`;
    if (!hallados.length) return caja.append(crear("p", { class: "vacio", text: "Eso no está en la carta. Probá con" }), ideas());

    let previa = null;
    for (const { id, seccion, plato } of hallados) {
      if (seccion !== previa) caja.append(crear("h3", { text: seccion.nombre }));
      previa = seccion;
      const fila = nodoPlato(plato, null, true), nombre = fila.querySelector(".nombre"), detalle = fila.querySelector(".detalle");
      nombre.textContent = "";
      nombre.append(...resaltar(plato[0], palabras));
      if (detalle) { detalle.textContent = ""; detalle.append(...resaltar(plato[2], palabras)); }
      caja.append(crear("a", { class: "plato ve", href: `#${id}` }, ...fila.childNodes));
    }
    $("buscar").scrollTop = 0;
  }
  $("q").addEventListener("input", buscar);
  $("abrir-buscar").addEventListener("click", () => { $("q").value = ""; buscar(); abrir($("buscar")); $("q").focus(); });

  /* ================= Arranque ================= */
  rotularLuz();
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    Portada.deslizar(y);
    ubicar(y);
  }, { passive: true });

  function acomodar() { ajustarTitulos(); medirCarta(); }
  let ancho = window.innerWidth;
  window.addEventListener("resize", () => { if (window.innerWidth !== ancho) { ancho = window.innerWidth; acomodar(); } });

  const letra = document.fonts ? Promise.all(["700 40px Antonio", "600 20px Antonio", "400 17px Newsreader"].map((f) => document.fonts.load(f))) : Promise.resolve();
  Promise.race([letra, new Promise((r) => setTimeout(r, 1200))]).catch(() => {}).then(() => {
    raiz.classList.add("lista");
    acomodar();
    Portada.empezar(hola.o);
    todos("[data-ver]").forEach((n) => vigia.observe(n));
    secciones.forEach((s) => cerca.observe(s));
    const d = location.hash && $(location.hash.slice(1));
    if (d) window.scrollTo(0, window.scrollY + d.getBoundingClientRect().top);
  });
  letra.then(() => { acomodar(); Portada.medir(); }).catch(() => {});

  /* ================= Diagnóstico: "?info=1" muestra qué ve la página en este equipo ================= */
  if (/[?&]info\b/.test(location.search)) {
    const caja = crear("pre", { class: "info" });
    document.body.append(caja);
    const soporta = (nombre, regla) => `${window.CSS && CSS.supports && CSS.supports(regla) ? "si" : "NO"} ${nombre}`;
    const navegador = (navigator.userAgent.match(/(SamsungBrowser|OPR|EdgA?|Firefox|CriOS|Chrome|Version)\/[\d.]+/g) || []).join(" ");
    const tiempos = [];
    let antes = performance.now();
    (function f(n) {
      tiempos.push(n - antes); antes = n;
      if (tiempos.length < 400) requestAnimationFrame(f);
      if (tiempos.length % 20) return;
      const t = tiempos.slice(-60).sort((a, b) => a - b), medio = t.reduce((a, b) => a + b, 0) / t.length;
      caja.textContent = [
        `Pide menos movimiento: ${matchMedia("(prefers-reduced-motion: reduce)").matches ? "SI" : "no"}`,
        `Version: ${suave ? "suave" : "completa"}${raiz.classList.contains("ligero") ? ", ligera" : ""}`,
        `Cuadros por segundo: ${Math.round(1000 / medio)} (peor ${Math.round(t[t.length - 1])} ms)`,
        `Pantalla: ${innerWidth}x${innerHeight} x${(devicePixelRatio || 1).toFixed(2)}`,
        `Memoria: ${navigator.deviceMemory || "?"} GB, nucleos: ${navigator.hardwareConcurrency || "?"}`,
        navegador,
        [soporta("svh", "height: 1svh"), soporta("parallax", "animation-timeline: view()"), `${document.startViewTransition ? "si" : "NO"} transicion`].join(" | ")
      ].join("\n");
    })(antes);
  }
})();
