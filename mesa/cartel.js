/*
  EL CARTEL DE MESA: 10 x 15 cm, la medida de los porta carteles y de las fotos de revelado.
  Arriba, la portada de la carta; al medio, el código; abajo, los datos para escribir a mano, con el mismo renglón de puntos que los precios.

  Se arma una sola vez como lista de piezas (en milímetros) y sale de dos maneras:
    Cartel.svg(datos)        vectores, para imprimir nítido en cualquier tamaño
    Cartel.lienzo(datos, k)  un canvas de k píxeles por milímetro, para la vista en 3D
  datos: { web, red, clave, foto, enlace }
    enlace   lo que abre el código, cuando no es la misma dirección que se lee
*/
const Cartel = (() => {
  "use strict";
  const ANCHO = 100, ALTO = 150, M = 8, SANGRE = 3; // la sangre es lo que sobra para cortar sin que quede un borde blanco
  const BORDO = "#4E0E1C", PAPEL = "#F2EDE5", TINTA = "#1F1013";
  const ALTA = 'Antonio, "Arial Narrow", sans-serif', TEXTO = "Newsreader, Georgia, serif";

  /* Los datos de muestra. Los usan la página, las fotos del horno y el video: se cambian solo acá.
     La dirección todavía no está registrada: es como quedaría. El código abre la demo de verdad, para poder escanearlo.
     Cuando el dominio exista, borrar "enlace" y rehacer las imágenes (ver brief.md, "Para publicar"). */
  const MUESTRA = { web: "fonterestobar.com.ar", enlace: "vektroar.github.io/fonte", red: "Fonte", clave: "acá va la clave" };

  const lapiz = document.createElement("canvas").getContext("2d");
  const medir = (t, peso, familia) => { lapiz.font = `${peso} 200px ${familia}`; return lapiz.measureText(t); };
  const anchoDe = (t, cuerpo, peso, familia) => medir(t, peso, familia).width / 200 * cuerpo;
  const mayuscula = (cuerpo, peso, familia) => medir("L", peso, familia).actualBoundingBoxAscent / 200 * cuerpo;

  function piezas({ web, red, clave, foto, enlace, filas: propias }) {
    const p = [];
    const caja = (x, y, w, h, color) => p.push({ que: "caja", x, y, w, h, color });
    const texto = (t, x, y, cuerpo, peso, familia, color, fin) => p.push({ que: "texto", t, x, y, cuerpo, peso, familia, color, fin });

    // El logo, con la O como ventana
    const L = LOGO.corrido, k = (ANCHO - M * 2) / L.w, altoLogo = L.h * k, corte1 = M + altoLogo + 7.4;
    caja(-SANGRE, -SANGRE, ANCHO + SANGRE * 2, corte1 + SANGRE, BORDO);
    if (foto) {
      const a = L.o.giro * Math.PI / 180, rx = (L.o.rx - L.o.g * .3) * k, ry = (L.o.ry - L.o.g * .3) * k;
      const w0 = Math.hypot(rx * Math.cos(a), ry * Math.sin(a)) * 2, h0 = Math.hypot(ry * Math.cos(a), rx * Math.sin(a)) * 2, w = Math.max(w0, h0 * .8);
      p.push({ que: "foto", foto, x: M + L.o.x * k, y: M + L.o.y * k, rx, ry, giro: L.o.giro, w, h: w / .8 });
    }
    p.push({ que: "trazo", d: L.d, x: M, y: M, k, color: PAPEL });

    // Los datos de abajo definen dónde empieza la franja
    const filas = (propias || [["Web", web], ["WiFi", red], ["Clave", clave]]).filter((f) => f[1]);
    const paso = 8.1, cuerpo = 6.5, alta = mayuscula(cuerpo, 600, ALTA), corte2 = ALTO - (M * 2 - .4 + alta + paso * (filas.length - 1));
    caja(-SANGRE, corte1, ANCHO + SANGRE * 2, corte2 - corte1, PAPEL);
    caja(-SANGRE, corte2, ANCHO + SANGRE * 2, ALTO + SANGRE - corte2, BORDO);
    filas.forEach(([nombre, valor], i) => {
      const y = corte2 + M - .4 + alta + paso * i, x1 = M + anchoDe(nombre, cuerpo, 600, ALTA) + 2.2, libre = ANCHO - M - x1 - 7;
      const c = Math.min(cuerpo, cuerpo * libre / anchoDe(valor, cuerpo, 600, ALTA));
      texto(nombre, M, y, cuerpo, 600, ALTA, PAPEL);
      texto(valor, ANCHO - M, y, c, 600, ALTA, PAPEL, true);
      p.push({ que: "puntos", x1, x2: ANCHO - M - anchoDe(valor, c, 600, ALTA) - 2.2, y: y - .4, color: PAPEL });
    });

    // El código: oscuro sobre claro, con aire alrededor, sin adornos que lo hagan más difícil de leer
    const aire = 7.4, abre = enlace || web, lado = corte2 - corte1 - aire * 2, y0 = corte1 + aire, q = codigoQR(`https://${abre.replace(/^https?:\/\//, "")}${/\/$|\/.*\.|\?/.test(abre) || !abre.includes("/") ? "" : "/"}`, "Q"), m = lado / q.lado;
    let d = "";
    for (let y = 0; y < q.lado; y++) for (let x = 0; x < q.lado; x++) {
      if (!q.oscuro(x, y)) continue;
      let n = 1;
      while (q.oscuro(x + n, y)) n++;
      d += `M${x} ${y}h${n}v1h-${n}z`;
      x += n;
    }
    p.push({ que: "trazo", d, x: M, y: y0, k: m, color: BORDO });

    const cx = M + lado + 5.4, cw = ANCHO - M - cx;
    const grande = cw / anchoDe("CARTA", 1, 700, ALTA), ma = mayuscula(grande, 700, ALTA);
    texto("LA", cx, y0 + ma, grande, 700, ALTA, BORDO);
    texto("CARTA", cx, y0 + ma * 2 + 2.6, grande, 700, ALTA, BORDO);
    const ayuda = ["Apuntá la cámara", "del celular", "al código."], chico = Math.min(4.7, cw / anchoDe(ayuda[0], 1, 400, TEXTO));
    ayuda.forEach((t, i) => texto(t, cx, y0 + lado - .2 - chico * 1.2 * (ayuda.length - 1 - i), chico, 400, TEXTO, TINTA));
    return p;
  }

  /* ---------- Vectores ---------- */
  const sinSignos = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const n = (v) => +v.toFixed(3);
  let serie = 0;
  function svg(datos, sangre = 0) {
    const s = piezas(datos).map((e) => {
      if (e.que === "caja") return `<rect x="${n(e.x)}" y="${n(e.y)}" width="${n(e.w)}" height="${n(e.h)}" fill="${e.color}"/>`;
      if (e.que === "trazo") return `<path transform="translate(${n(e.x)} ${n(e.y)}) scale(${+e.k.toFixed(6)})" fill="${e.color}" d="${e.d}"/>`;
      if (e.que === "puntos") return `<path d="M${n(e.x1)} ${n(e.y)}H${n(e.x2)}" stroke="${e.color}" stroke-opacity=".55" stroke-width=".55" stroke-linecap="round" stroke-dasharray="0 1.45"/>`;
      if (e.que === "texto") return `<text x="${n(e.x)}" y="${n(e.y)}"${e.familia === TEXTO ? ` style="font-variation-settings:'opsz' 44"` : ""} font-family='${e.familia}' font-size="${n(e.cuerpo)}" font-weight="${e.peso}" fill="${e.color}"${e.fin ? ' text-anchor="end"' : ""}>${sinSignos(e.t)}</text>`;
      const id = `ventana-${++serie}`;
      return `<clipPath id="${id}"><ellipse cx="${n(e.x)}" cy="${n(e.y)}" rx="${n(e.rx)}" ry="${n(e.ry)}" transform="rotate(${e.giro} ${n(e.x)} ${n(e.y)})"/></clipPath>` +
        `<image clip-path="url(#${id})" href="${e.foto.src || e.foto}" x="${n(e.x - e.w / 2)}" y="${n(e.y - e.h / 2)}" width="${n(e.w)}" height="${n(e.h)}" preserveAspectRatio="xMidYMid slice"/>`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-sangre} ${-sangre} ${ANCHO + sangre * 2} ${ALTO + sangre * 2}" role="img" aria-label="Cartel de mesa de Fonte: código para ver la carta, dirección web y clave del WiFi">${s}</svg>`;
  }

  /* ---------- Píxeles ---------- */
  function lienzo(datos, k, donde) {
    const c = donde || document.createElement("canvas"), x = c.getContext("2d");
    c.width = Math.round(ANCHO * k); c.height = Math.round(ALTO * k);
    for (const e of piezas(datos)) {
      x.save();
      x.fillStyle = x.strokeStyle = e.color || "#000";
      if (e.que === "caja") x.fillRect(e.x * k, Math.round(e.y * k), e.w * k, Math.round((e.y + e.h) * k) - Math.round(e.y * k));
      else if (e.que === "trazo") { x.translate(e.x * k, e.y * k); x.scale(e.k * k, e.k * k); x.fill(new Path2D(e.d)); }
      else if (e.que === "puntos") { x.globalAlpha = .55; x.lineWidth = .55 * k; x.lineCap = "round"; x.setLineDash([0, 1.45 * k]); x.beginPath(); x.moveTo(e.x1 * k, e.y * k); x.lineTo(e.x2 * k, e.y * k); x.stroke(); }
      else if (e.que === "texto") { x.font = `${e.peso} ${e.cuerpo * k}px ${e.familia}`; x.textAlign = e.fin ? "right" : "left"; x.fillText(e.t, e.x * k, e.y * k); }
      else {
        x.beginPath(); x.ellipse(e.x * k, e.y * k, e.rx * k, e.ry * k, e.giro * Math.PI / 180, 0, Math.PI * 2); x.clip();
        x.drawImage(e.foto, (e.x - e.w / 2) * k, (e.y - e.h / 2) * k, e.w * k, e.h * k);
      }
      x.restore();
    }
    return c;
  }
  const letras = () => (document.fonts ? Promise.all([`700 40px ${ALTA}`, `600 40px ${ALTA}`, `400 40px ${TEXTO}`].map((f) => document.fonts.load(f, "Aá"))) : Promise.resolve());

  return { ANCHO, ALTO, SANGRE, MUESTRA, svg, lienzo, letras };
})();
