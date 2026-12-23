(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const todos = (sel, donde = document) => [...donde.querySelectorAll(sel)];
  const raiz = document.documentElement;
  const suave = raiz.classList.contains("suave"); // solo si la persona eligió "Ver sin animaciones"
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
    nodo.append(...hijos.filter(Boolean));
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

  /* Las tazas, dibujadas a escala entre sí. Medidas: boca, base, alto, cuánto se redondea abajo, asa (ancho y alto) y plato. */
  const TAZAS = [
    { boca: 29, base: 13, alto: 21, panza: .62, asa: [7, 11], plato: 44 },
    { boca: 25, base: 19, alto: 37, panza: .16, asa: [9, 19], plato: 42 },
    { boca: 45, base: 20, alto: 30, panza: .6, asa: [10, 16], plato: 62 },
    { boca: 53, base: 30, alto: 44, panza: .42, asa: [13, 25], plato: 74 }
  ];
  function nodoTaza(i) {
    const { boca, base, alto, panza, asa: [aw, ah], plato } = TAZAS[i], b = boca / 2, s = base / 2, y = (n) => -alto * n;
    const cuerpo = `M${-b} ${-alto}C${-b} ${y(1 - (1 - panza) * .9)} ${-s - (b - s) * (.35 + panza * .5)} 0 ${-s} 0H${s}C${s + (b - s) * (.35 + panza * .5)} 0 ${b} ${y(1 - (1 - panza) * .9)} ${b} ${-alto}Z`;
    // El asa sale de cerca del borde y vuelve a la taza más abajo, donde la taza ya se angostó
    const a0 = -alto + 3.5, a1 = a0 + ah, bx = b - (b - s) * Math.pow(Math.max(0, (a1 + alto) / alto), panza > .3 ? 2.6 : 1) * .8;
    const vapor = i === 0 ? [0] : i === 3 ? [-10, 0, 10] : [-5, 5];
    // Va en capas: loza, café, y encima un marco del color del fondo con el hueco de la taza, más el contorno. El café y el
    // vapor se mueven enteros y de eso se ocupa la placa de video: no hay que volver a pintar la taza en cada cuadro
    const vista = { viewBox: "-44 -64 88 76", "aria-hidden": "true" }, pc = (n) => `${(n * 100).toFixed(2)}%`;
    return crear("span", { class: "taza" },
      dibujo("svg", vista, dibujo("path", { class: "loza", d: cuerpo })),
      crear("span", { class: "hueco", style: `left:${pc((44 - b) / 88)};width:${pc(boca / 88)};top:${pc((64 - alto) / 76)};height:${pc(alto / 76)}` }, crear("span", { class: "cafe" })),
      dibujo("svg", vista,
        dibujo("path", { class: "tapa", "fill-rule": "evenodd", d: `M${-b - .6} ${-alto}H${b + .6}V.6H${-b - .6}Z${cuerpo}` }),
        dibujo("path", { class: "asa", d: `M${b - 1} ${a0}h2.500c${aw * 1.15} 0 ${aw * 1.05} ${ah} ${bx - b - 1.5} ${a1 - a0}` }),
        dibujo("path", { class: "borde", d: cuerpo }),
        dibujo("path", { class: "platito", d: `M${-plato / 2} 3H${plato / 2}C${plato / 2 - 5} 8.500 ${plato / 2 - 12} 10 ${plato / 2 - 18} 10H${-plato / 2 + 18}C${-plato / 2 + 12} 10 ${-plato / 2 + 5} 8.500 ${-plato / 2} 3Z` })),
      dibujo("svg", { class: "vapor", ...vista }, ...vapor.map((x, n) => dibujo("path", { d: `M${x} ${-alto - 4 - n % 2 * 1.5}c-3.500-3 3.500-6 0-9s3-5.500 .5-8` }))));
  }
  // Si todos los cafés cuestan lo mismo en cada tamaño, no hace falta una tabla: se muestran las tazas con su precio
  function nodoTazas(g, ids) {
    const nombres = g.platos.map((p) => p[0]), ultimo = nombres[nombres.length - 1];
    const lista = [nombres[0], ...nombres.slice(1, -1).map((n) => n.toLowerCase())].join(", ");
    return crear("div", { class: "tazas", id: ids[0], "data-ver": "" },
      crear("h4", { class: "nombre", text: nombres.length > 1 ? `${lista} o ${ultimo.toLowerCase()}` : ultimo }),
      crear("ul", { class: "tazas-fila" }, ...g.columnas.map((c, i) => crear("li", { style: `--c:${i}` },
        nodoTaza(i), crear("span", { class: "tazas-nombre", text: c }), crear("span", { class: "tazas-precio", text: precio(g.platos[0][1][i]) })))));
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
      const anotar = (id, p) => indicePlatos.push({ id, seccion: s, plato: p, busca: llano([s.nombre, g.titulo, p[0], p[2]].join(" ")) });
      const sumar = (p, id, casa) => {
        const nodo = nodoPlato(p, id, !g.columnas);
        if (casa) nodo.classList.add("casa");
        nodo.setAttribute("data-ver", "");
        lista.append(nodo);
        anotar(id, p);
      };
      const enTazas = g.tazas && g.platos.every((p) => String(p[1]) === String(g.platos[0][1]));
      let tazas = null;
      if (enTazas) {
        const id = `${s.id}-${gi}-0`;
        tazas = nodoTazas(g, [id]);
        g.platos.forEach((p) => anotar(id, p));
      } else g.platos.forEach((p, pi) => sumar(p, `${s.id}-${gi}-${pi}`));
      // El plato "Fonte" cierra la lista, destacado
      if (s.casa && gi === ultimo) sumar([`${s.casa[0]} Fonte`, s.casa[1], s.casa[2]], `${s.id}-casa`, true);

      const conTabla = g.columnas && !enTazas, dos = conTabla && g.columnas.length === 2 ? " dos" : "";
      const grupo = crear("div", { class: "grupo" + (conTabla ? " con-columnas" : "") + dos },
        g.foto && nodoFoto(g.foto),
        g.titulo && crear("h3", { text: g.titulo }),
        tazas,
        conTabla && crear("div", { class: "columnas" + dos }, crear("span"), ...g.columnas.map((c) => crear("span", { text: c }))),
        lista.children.length > 0 && lista);
      if (conTabla) grupo.style.setProperty("--cols", g.columnas.length);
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
      ln.style.fontSize = `${Math.min((ancho - 2) / em, tope).toFixed(1)}px`; // 2 px de margen: la última letra no roza el borde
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

  /* ================= Saludo y pie ================= */
  const hora = Number(raiz.dataset.hora);
  const hola = SALUDOS.find((x) => [hora, hora + 24].some((h) => h >= x.desde && h < x.hasta)) || SALUDOS[1];
  $("saludo-titulo").textContent = hola.titulo;
  $("saludo-texto").textContent = hola.texto;
  $("mapa").textContent = LOCAL.direccion;
  $("mapa").href = LOCAL.mapa;
  $("instagram").href = LOCAL.instagram;
  $("marca").setAttribute("viewBox", `0 0 ${LOGO.corrido.w} ${LOGO.corrido.h}`);
  $("marca").append(dibujo("path", { fill: "currentColor", d: LOGO.corrido.d }));

  // La carta se ve igual en todos los celulares. Quien se marea o prefiere calma la puede frenar desde el pie
  $("animaciones").textContent = suave ? "Ver con animaciones" : "Ver sin animaciones";
  $("animaciones").addEventListener("click", () => {
    try { localStorage.setItem("fonte-calma", suave ? "" : "1"); } catch (e) { /* sin memoria vale para esta visita */ }
    const u = new URL(location.href);
    u.searchParams.set("animar", suave ? "1" : "0");
    location.replace(u);
  });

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
  todos("[data-luz-boton]").forEach((b) => b.addEventListener("click", () => {
    giro += 180; // siempre hacia adelante, como el día
    raiz.style.setProperty("--giro", `${giro}deg`);
    raiz.dataset.luz = raiz.dataset.luz === "noche" ? "dia" : "noche";
    try { sessionStorage.setItem("fonte-luz", raiz.dataset.luz); } catch (e) { /* sin memoria no pasa nada */ }
    rotularLuz();
    Portada.cambiarLuz(b);
  }));

  /* ================= Viajes: desplazamientos animados propios ================= */
  // No dependen de la configuración del celular, y se cortan apenas la persona toca la pantalla
  const viaje = (() => {
    let id = 0;
    const curva = (n) => (n < .5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2);
    const parar = () => { cancelAnimationFrame(id); id = 0; };
    for (const e of ["touchstart", "wheel", "keydown", "pointerdown"]) window.addEventListener(e, parar, { passive: true });
    return {
      parar,
      get activo() { return id !== 0; },
      ir(y, ms) {
        parar();
        if (suave) return window.scrollTo(0, y);
        const y0 = window.scrollY, t0 = performance.now();
        const paso = (t) => {
          const n = Math.min(1, Math.max(0, (t - t0) / ms));
          id = n < 1 ? requestAnimationFrame(paso) : 0;
          window.scrollTo(0, y0 + (y - y0) * curva(n));
        };
        id = requestAnimationFrame(paso);
      }
    };
  })();

  /* ================= Dónde estoy ================= */
  const barra = $("barra"), donde = $("donde"), secciones = todos(".sec");
  const enlaces = CARTA.map((s) => crear("a", { href: `#${s.id}`, text: s.nombre }));
  const pasos = CARTA.map(() => crear("i"));
  document.querySelector("#tira ul").append(...enlaces.map((a) => crear("li", {}, a)));
  $("avance").append(...pasos);

  // Las posiciones se miden una vez: al deslizar no se consulta el diseño, que es lo que traba a los celulares lentos
  let topes = [], linea = 0, llegada = 0, actual = -1, aLaVista = false;
  barra.inert = true; // fuera de la pantalla no se puede tocar ni enfocar
  function medirCarta() {
    const y = window.scrollY;
    secciones.forEach((s) => { s.style.contentVisibility = "visible"; });
    topes = secciones.map((s) => s.getBoundingClientRect().top + y);
    // El navegador dibuja solo las secciones que están cerca de la pantalla. Con el alto exacto, nada salta
    // Se le resta el aire de arriba, que el navegador suma aparte
    const altos = secciones.map((s) => (s.getBoundingClientRect().height - parseFloat(getComputedStyle(s).paddingTop)).toFixed(2));
    secciones.forEach((s, i) => { s.style.containIntrinsicSize = `auto ${altos[i]}px`; s.style.contentVisibility = "auto"; });
    linea = window.innerHeight * .45;
    llegada = Math.round($("carta").getBoundingClientRect().top + y);
    ubicar(y);
  }
  function ubicar(y) {
    const ve = y > llegada - window.innerHeight * .4;
    if (ve !== aLaVista) { aLaVista = ve; barra.classList.toggle("a-la-vista", ve); barra.inert = !ve; }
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

  /* Pasar por la O de una sola vez: quien desliza un poco y suelta no se queda en las fotos.
     Al frenar en medio de la portada, el viaje se completa solo: hacia la carta si venía bajando, hacia el logo si venía subiendo. */
  let tocando = false, yAntes = 0, bajando = true, alSoltar = 0;
  function completar() {
    if (tocando || viaje.activo || suave || conCapa) return;
    const y = window.scrollY;
    if (y <= 1 || y >= llegada - 1) return;
    const aLaCarta = bajando ? y > 12 : y > llegada * .86;
    const falta = Math.abs((aLaCarta ? llegada : 0) - y) / llegada;
    viaje.ir(aLaCarta ? llegada : 0, 380 + 950 * falta);
  }
  function esperarParaCompletar() { clearTimeout(alSoltar); alSoltar = setTimeout(completar, 90); }
  const toca = () => { tocando = true; clearTimeout(alSoltar); }, suelta = () => { tocando = false; esperarParaCompletar(); };
  window.addEventListener("touchstart", toca, { passive: true });
  window.addEventListener("touchend", suelta, { passive: true });
  window.addEventListener("touchcancel", suelta, { passive: true });
  window.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") toca(); }, { passive: true });
  window.addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") suelta(); }, { passive: true });

  const alturaDe = (destino, centrar) => { const caja = destino.getBoundingClientRect(); return Math.round(window.scrollY + caja.top - (centrar ? Math.max(20, (innerHeight - caja.height) / 2) : 0)); };
  function ir(destino) {
    const y0 = window.scrollY, y = alturaDe(destino);
    if (destino.id === "carta") return viaje.ir(y, 1500); // desde la portada se recorre entero, pasando por la O
    // Saltos largos: se llega cerca de golpe y el último tramo se desliza
    if (Math.abs(y - y0) > innerHeight * 2.2) window.scrollTo(0, y + (y > y0 ? -1 : 1) * innerHeight * .6);
    requestAnimationFrame(() => viaje.ir(y, 620));
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    const destino = a && $(a.hash.slice(1));
    if (!destino) return;
    e.preventDefault();
    const capa = a.closest("dialog, .indice"), esPlato = destino.matches(".plato, .tazas");
    if (!capa) return ir(destino);
    // Desde una capa, la página se acomoda mientras está tapada (el trabajo pesado no se ve) y entra deslizándose al destaparla
    let sentido = 0;
    cerrar(capa, () => {
      const y0 = window.scrollY, y = alturaDe(destino, esPlato);
      sentido = Math.sign(y - y0);
      window.scrollTo(0, y);
      if (esPlato) { destino.classList.remove("senal"); void destino.offsetWidth; destino.classList.add("senal"); }
    }, () => {
      if (!suave && sentido && carta.animate) carta.animate([{ transform: `translateY(${sentido * 34}vh)` }, { transform: "none" }], { duration: 760, easing: "cubic-bezier(.16, 1, .3, 1)" });
    });
  });

  /* ================= Secciones y búsqueda ================= */
  /* Por qué abre al instante en cualquier celular:
     - El índice está siempre armado, invisible: al tocar no hay que calcularlo.
     - El telón, la lista y la entrada de la página son transformaciones: las mueve la placa de video sola, aunque el procesador esté ocupado.
     - Lo pesado (frenar la página, saltar a otra sección) se hace cuando la pantalla está tapada o ya no se mueve nada. */
  const indice = $("indice"), telon = indice.querySelector(".telon"), carta = $("carta");
  const dosCuadros = (f) => requestAnimationFrame(() => requestAnimationFrame(f));
  let conCapa = null, guardia = null;
  function trabar(si) {
    raiz.classList.toggle("tapado", si);
    if (conCapa !== indice && si) return; // la búsqueda es un <dialog>: el navegador ya deja quieto lo demás
    $("portada").inert = carta.inert = si;
    barra.inert = si || !aLaVista;
  }
  function abrir(capa) {
    if (conCapa) return;
    viaje.parar();
    conCapa = capa;
    if (capa !== indice) {
      if (capa.showModal) capa.showModal(); else capa.setAttribute("open", "");
      void capa.offsetWidth;
      capa.classList.add("abierta");
      return trabar(true);
    }
    capa.hidden = false;
    capa.classList.add("viva");
    const lista = () => { if (conCapa === capa && !capa.classList.contains("cerrando")) capa.classList.add("abierta"); };
    const listo = () => { if (conCapa !== capa || capa.classList.contains("cerrando")) return; capa.classList.add("llena"); trabar(true); capa.querySelector("[data-cerrar]").focus({ preventScroll: true }); };
    if (suave || !telon.animate) { dosCuadros(lista); setTimeout(listo, 200); } else {
      telon.animate([{ transform: "scale(.001)" }, { transform: "scale(6)" }], { duration: 700, easing: "cubic-bezier(.7, 0, .15, 1)", fill: "forwards" }).onfinish = listo;
      setTimeout(lista, 110); // los primeros cuadros quedan solo para el telón
      if (window.innerWidth > raiz.clientWidth) raiz.classList.add("tapado"); // con barra de desplazamiento a la vista, que no se corra nada al final
    }
    // El botón Atrás de Android cierra el índice en vez de salir de la página
    if (window.CloseWatcher) try { guardia = new CloseWatcher(); guardia.onclose = () => { guardia = null; cerrar(indice); }; } catch (e) { guardia = null; }
  }
  // "tapada" corre con la pantalla todavía cubierta; "destapar", en el mismo cuadro en que empieza a abrirse
  function cerrar(capa, tapada, destapar) {
    if (conCapa !== capa || capa.classList.contains("cerrando")) return;
    if (guardia) { const g = guardia; guardia = null; g.destroy(); }
    capa.classList.add("cerrando");
    const volver = !tapada, conTelon = capa === indice && !suave && telon.animate;
    const abrirse = () => {
      if (destapar) destapar();
      if (conTelon) {
        // Arranca del tamaño justo que tapa la pantalla: se empieza a abrir en el primer cuadro
        const W = window.innerWidth, H = window.innerHeight, M = Math.max(W, H), justo = Math.hypot(.82 * W / (.25 * M), H / (.317 * M)) * 1.02;
        capa.classList.remove("llena");
        telon.animate([{ transform: `scale(${justo.toFixed(3)})` }, { transform: "scale(.001)" }], { duration: 480, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "forwards" });
      } else capa.classList.remove("abierta");
      setTimeout(() => {
        if (capa.close) capa.close();
        capa.classList.remove("viva", "abierta", "cerrando", "llena");
        if (telon.getAnimations && capa === indice) telon.getAnimations().forEach((x) => x.cancel());
        conCapa = null;
        trabar(false);
        if (volver && capa === indice) $("abrir-indice").focus({ preventScroll: true });
      }, conTelon ? 480 : 200);
    };
    // La lista ya se está yendo cuando se hace el salto: el toque responde en el acto
    if (tapada) dosCuadros(() => { tapada(); dosCuadros(abrirse); }); else abrirse();
  }
  indice.querySelector("[data-cerrar]").addEventListener("click", () => cerrar(indice));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && conCapa === indice) cerrar(indice); });
  const buscador = $("buscar");
  buscador.addEventListener("cancel", (e) => { e.preventDefault(); cerrar(buscador); });
  buscador.querySelector("[data-cerrar]").addEventListener("click", () => cerrar(buscador));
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
    if (window.innerWidth >= 960) $("indice-foto").setAttribute("href", chica(CARTA[Math.max(0, actual)].foto)); // en el celular esa foto no va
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

  /* ================= Precalentamiento ================= */
  // La primera vez que la placa de video dibuja algo nuevo (una letra gigante, una línea de puntos, una taza) prepara un programa
  // para eso y se frena un instante. Para que no pase en medio de una animación, apenas termina la entrada se dibuja una muestra
  // de cada cosa, casi transparente, y se saca. También se deja listo el neón del modo oscuro
  let muestra = null;
  function enfriar() { if (muestra) { muestra.remove(); muestra = null; } }
  function precalentar() {
    indice.hidden = false; // desde ahora el índice queda armado e invisible, listo para abrir
    if (suave || conCapa || document.hidden || window.scrollY > 4) return;
    const caja = muestra = crear("div", { class: "muestra", "aria-hidden": "true" }, ...[".titulo", ".foto", ".plato", ".tazas"].map((s) => document.querySelector(s)).map((n) => n && n.cloneNode(true)));
    todos("[id]", caja).forEach((n) => n.removeAttribute("id"));
    $("frente").append(caja);
    Portada.precalentar();
    requestAnimationFrame(() => requestAnimationFrame(() => [...caja.children].forEach((n) => n.classList.add("ve"))));
    setTimeout(enfriar, 1000);
  }

  /* ================= Arranque ================= */
  rotularLuz();
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    if (y !== yAntes) bajando = y > yAntes;
    yAntes = y;
    if (muestra && y > 4) enfriar();
    Portada.deslizar(y);
    ubicar(y);
    if (y < llegada && !tocando) esperarParaCompletar();
  }, { passive: true });

  function acomodar() { ajustarTitulos(); medirCarta(); }
  let ancho = window.innerWidth;
  window.addEventListener("resize", () => { if (window.innerWidth !== ancho) { ancho = window.innerWidth; acomodar(); } });

  const letra = document.fonts ? Promise.all(["700 40px Antonio", "600 20px Antonio", "400 17px Newsreader"].map((f) => document.fonts.load(f))) : Promise.resolve();
  Promise.race([letra, new Promise((r) => setTimeout(r, 1200))]).catch(() => {}).then(() => {
    raiz.classList.add("lista");
    acomodar();
    Portada.empezar(hola.o, window.scrollY);
    setTimeout(precalentar, 1500);
    todos("[data-ver]").forEach((n) => vigia.observe(n));
    secciones.forEach((s) => cerca.observe(s));
    const d = location.hash && $(location.hash.slice(1));
    if (d) window.scrollTo(0, window.scrollY + d.getBoundingClientRect().top);
  });
  letra.then(() => { acomodar(); Portada.medir(); }).catch(() => {});

  // Se puede agregar a la pantalla de inicio, pero la carta no se lo pide a nadie
  window.addEventListener("beforeinstallprompt", (e) => e.preventDefault());

  /* ================= Diagnóstico: "?info=1" muestra qué ve la página en este equipo ================= */
  if (/[?&]info\b/.test(location.search)) {
    const caja = crear("pre", { class: "info" });
    document.body.append(caja);
    const navegador = (navigator.userAgent.match(/(SamsungBrowser|OPR|EdgA?|Firefox|CriOS|Chrome|Version)\/[\d.]+/g) || []).join(" ");
    const tiempos = [];
    let antes = performance.now();
    (function f(n) {
      tiempos.push(n - antes); antes = n;
      if (tiempos.length > 90) tiempos.shift();
      requestAnimationFrame(f);
      if (Math.floor(n / 400) === Math.floor((n - tiempos[tiempos.length - 1]) / 400)) return;
      const medio = tiempos.reduce((a, b) => a + b, 0) / tiempos.length, e = Portada.estado();
      caja.textContent = [
        `Cuadros por segundo: ${Math.round(1000 / medio)} (peor ${Math.round(Math.max(...tiempos))} ms)`,
        `Al pasar por la O: ${e.cuadro ? Math.round(1000 / e.cuadro) + " por segundo" : "todavia no se midio, desliza"}`,
        `Nitidez: ${e.nitida.toFixed(2)} quieta, ${e.movimiento.toFixed(2)} en movimiento`,
        `Pantalla: ${innerWidth}x${innerHeight} x${(devicePixelRatio || 1).toFixed(2)}`,
        `Memoria: ${navigator.deviceMemory || "?"} GB, nucleos: ${navigator.hardwareConcurrency || "?"}`,
        `El celular pide menos movimiento: ${matchMedia("(prefers-reduced-motion: reduce)").matches ? "si" : "no"}`,
        navegador
      ].join("\n");
    })(antes);
  }
})();
