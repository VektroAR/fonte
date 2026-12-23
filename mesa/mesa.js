/* La página del cartel: une la vista en 3D, el dibujo de frente, los datos y la hoja para imprimir. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const PLATO = "../img/o/hamburguesa.webp";
  // La clave de verdad la pone el local. Acá se empieza con los datos de muestra (cartel.js)
  const datos = { ...Cartel.MUESTRA };
  const par = new URLSearchParams(location.search);
  let visor = null, pose = 0, calma = par.get("animar") === "0";
  try { calma = calma || (par.get("animar") === null && localStorage.getItem("fonte-calma") === "1"); } catch (e) { /* sin memoria */ }

  /* ---------- Hoja para imprimir ---------- */
  // "?imprenta" prepara un cartel por página, con 3 mm de más por lado para que la imprenta corte.
  // "?hoja" es la A4 de siempre, sin cargar el 3D: así se generan los PDF
  const imprenta = par.has("imprenta"), S = Cartel.SANGRE, medidas = imprenta ? [Cartel.ANCHO + S * 2, Cartel.ALTO + S * 2] : [297, 210];
  document.head.append(Object.assign(document.createElement("style"), { textContent: `@page { size: ${medidas[0]}mm ${medidas[1]}mm; margin: 0 }` }));
  function hoja(d) {
    const [w, h] = medidas, pieza = (x, y) => Cartel.svg(d, S).replace("<svg ", `<svg x="${x - S}" y="${y - S}" width="${Cartel.ANCHO + S * 2}" height="${Cartel.ALTO + S * 2}" `);
    if (imprenta) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${pieza(S, S)}</svg>`;
    const y = 27, xs = [41.5, 155.5], marca = [];
    for (const x of xs) for (const cx of [x, x + Cartel.ANCHO]) for (const cy of [y, y + Cartel.ALTO]) {
      const dx = cx === x ? -1 : 1, dy = cy === y ? -1 : 1;
      marca.push(`M${cx + dx * 3.6} ${cy}h${dx * 3.2}M${cx} ${cy + dy * 3.6}v${dy * 3.2}`);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${xs.map((x) => pieza(x, y)).join("")}<path d="${marca.join("")}" stroke="#000" stroke-width=".2" fill="none"/>` +
      `<text x="148.5" y="197" text-anchor="middle" font-family="Newsreader, Georgia, serif" font-size="3.6" fill="#555">Cartel de mesa, 10 × 15 cm. Imprimir a tamaño real (100 %) y cortar por las marcas.</text></svg>`;
  }

  /* ---------- Dibujo ---------- */
  let ultimo = "";
  function dibujar() {
    const clave = JSON.stringify(datos);
    if (clave === ultimo) return;
    try {
      const d = { ...datos, foto: PLATO };
      $("plano").innerHTML = Cartel.svg(d);
      $("hoja").innerHTML = hoja(d);
      if (visor) visor.arte(datos);
      ultimo = clave;
      $("aviso").textContent = "";
    } catch (e) { $("aviso").textContent = "Esa dirección es demasiado larga para un código fácil de leer."; }
  }
  for (const k of ["web", "red", "clave"]) {
    const campo = $(`d-${k}`), muestra = datos[k];
    campo.value = k === "clave" ? "" : muestra;
    campo.placeholder = muestra;
    let espera = 0;
    campo.addEventListener("input", () => {
      const v = campo.value.trim();
      datos[k] = (k === "web" ? v.replace(/^https?:\/\//i, "").replace(/\s+/g, "").replace(/\/$/, "") : v) || muestra;
      if (k === "web") datos.enlace = datos.web === muestra ? Cartel.MUESTRA.enlace : ""; // con otra dirección, el código abre esa
      clearTimeout(espera);
      espera = setTimeout(dibujar, 160);
    });
  }
  $("datos").addEventListener("submit", (e) => { e.preventDefault(); dibujar(); window.print(); });
  Cartel.letras().catch(() => {}).then(dibujar);
  setTimeout(dibujar, 1500); // si las letras tardan, se dibuja igual y después se corrige
  if (document.fonts) document.fonts.ready.then(() => { ultimo = ""; dibujar(); });

  /* ---------- 3D ---------- */
  function poner(n) {
    pose = n;
    document.querySelectorAll("[data-pose]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.pose) === n)));
    if (visor) visor.pose(n);
    else { const f = $("foto"); f.previousElementSibling.srcset = n ? "foto-parado-ancha.webp" : "foto-pegado-ancha.webp"; f.src = n ? "foto-parado.webp" : "foto-pegado.webp"; }
  }
  document.querySelectorAll("[data-pose]").forEach((b) => b.addEventListener("click", () => { if (Number(b.dataset.pose) !== pose) poner(Number(b.dataset.pose)); }));

  const cargar = (src) => new Promise((bien, mal) => { const s = document.createElement("script"); s.src = src; s.onload = bien; s.onerror = mal; document.head.append(s); });
  async function empezar3D() {
    const lienzo = $("mesa3d");
    await cargar("texturas.js");
    visor = await Visor.crear(lienzo, { datos, calma });
    if (pose) visor.pose(pose);
    lienzo.classList.add("lista");
    const foto = $("foto"); setTimeout(() => { if (visor) foto.style.visibility = "hidden"; }, 700); // ya no se ve: que la tablet no la siga pintando
    if (!calma && !pose) setTimeout(() => visor.presentar(), 550);
    // Fuera de la vista no se dibuja nada
    new IntersectionObserver(([e]) => visor.activar(e.isIntersecting), { threshold: .05 }).observe(lienzo);
    lienzo.addEventListener("webglcontextlost", (e) => { e.preventDefault(); foto.style.visibility = ""; lienzo.classList.remove("lista"); visor.activar(false); visor = null; });
    window.visor = visor;
  }
  // "?info=1" muestra cómo le va al 3D en este equipo: cuadros por segundo mientras se mueve y con qué nitidez
  if (par.has("info")) {
    const caja = Object.assign(document.createElement("pre"), { className: "info" });
    document.body.append(caja);
    setInterval(() => {
      const e = visor && visor.estado;
      caja.textContent = !e ? "3D: cargando o sin soporte" : [`Moviendose: ${e.ritmo ? Math.round(1000 / e.ritmo) + " cuadros por segundo" : "gira la mesa para medir"} (la pantalla da ${Math.round(1000 / e.base)})`, `Nitidez: ${e.nitidez.toFixed(2)} moviendose, ${(devicePixelRatio || 1).toFixed(2)} quieta`, `Cada cuadro le lleva ${e.placa.toFixed(1)} ms a la placa`, `Tela: ${e.tela}, bordes x${e.muestras}`].join("\n");
    }, 400);
  }
  window.addEventListener("beforeinstallprompt", (e) => e.preventDefault());
  if (!imprenta && !par.has("hoja")) window.addEventListener("load", () => empezar3D().catch(() => { $("pista").textContent = ""; $("mesa3d").remove(); }));
})();
