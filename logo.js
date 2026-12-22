/*
  EL LOGO DE FONTE, calcado de su carta y de su perfil.
  Cada letra es una sola pieza y todo el logo es un único trazado: no hay uniones a la vista ni zonas que se
  oscurezcan al volverse transparente. Lo usan la portada, el pie y el cartel de mesa.

  LOGO.apilado  FO / N / TE, como en la carta     LOGO.corrido  en una línea, como en Instagram
    d       trazado completo (SVG)                  letras  el trazado sin la O
    o       la O: centro, radios, giro y grosor     guias   por dónde se dibuja cada trazo al entrar: x1, y1, x2, y2, ancho, orden
*/
const LOGO = (() => {
  "use strict";
  const A = 287.3; // alto de las letras
  const F = (b) => [[0, 0], [123.8, 0], [123.8, b], [28, b], [28, 80], [112, 80], [112, 80 + b], [28, 80 + b], [28, A], [0, A]];
  // La diagonal nace del palo izquierdo y termina en una base recta contra el derecho
  const N = [[0, 0], [62.8, 0], [114.1, 259.2], [121.5, 259.2], [121.5, 0], [151.5, 0], [151.5, A], [89.8, A], [38.6, 27.9], [29.7, 27.9], [29.7, A], [0, A]];
  // La T y la E comparten la barra de arriba
  const TE = (b) => [[0, 0], [253.9, 0], [253.9, b], [167.5, b], [167.5, 80.4], [238.2, 80.4], [238.2, 80.4 + b], [167.5, 80.4 + b], [167.5, A - b], [253.9, A - b],
    [253.9, A], [139.4, A], [139.4, b], [80.4, b], [80.4, A], [50.9, A], [50.9, b], [0, b]];
  const O = { rx: 80.8, ry: 140, giro: 17.4, g: 29.3 };

  const n = (x) => +x.toFixed(2);
  const poligono = (puntos, dx, dy) => "M" + puntos.map(([x, y]) => `${n(x + dx)} ${n(y + dy)}`).join("L") + "Z";
  // El contorno de afuera gira para un lado y el de adentro para el otro: así el hueco queda hueco aunque otra letra pise el aro
  function aro({ x, y, rx, ry, giro, g }) {
    const a = giro * Math.PI / 180, vuelta = (a1, b1, s) => {
      const px = b1 * Math.sin(a), py = -b1 * Math.cos(a), arco = `A${n(a1)} ${n(b1)} ${giro} 1 ${s} `;
      return `M${n(x + px)} ${n(y + py)}${arco}${n(x - px)} ${n(y - py)}${arco}${n(x + px)} ${n(y + py)}Z`;
    };
    return vuelta(rx + g / 2, ry + g / 2, 1) + vuelta(rx - g / 2, ry - g / 2, 0);
  }
  function armar({ w, h, o, f, nn, te, b, bte }) {
    const letras = poligono(F(b), ...f) + poligono(N, ...nn) + poligono(TE(bte), ...te), O1 = { ...O, x: o[0], y: o[1] };
    const mover = (lista, [dx, dy]) => lista.map(([x1, y1, x2, y2, g, k]) => [x1 + dx, y1 + dy, x2 + dx, y2 + dy, g, k]);
    const guias = [
      ...mover([[14, A + 2, 14, -2, 36, 0], [-2, b / 2, 127, b / 2, b + 8, 1], [-2, 80 + b / 2, 114, 80 + b / 2, b + 8, 2]], f),
      ...mover([[14.8, A + 2, 14.8, -2, 36, 3], [47.4, -8, 105.3, A + 8, 44, 4], [136.5, A + 2, 136.5, -2, 38, 5]], nn),
      ...mover([[-2, bte / 2, 257, bte / 2, bte + 8, 4], [65.6, 0, 65.6, A + 2, 38, 5], [153.4, 0, 153.4, A + 2, 36, 6], [138, 80.4 + bte / 2, 241, 80.4 + bte / 2, bte + 8, 7], [138, A - bte / 2, 257, A - bte / 2, bte + 8, 8]], te)
    ];
    return { w, h, o: O1, letras, d: letras + aro(O1), guias };
  }
  return {
    apilado: armar({ w: 417, h: 608.2, o: [184.1, 150.6], f: [2.1, 7.9], nn: [265.5, 141.3], te: [0, 320.9], b: 28.4, bte: 26.8 }),
    corrido: armar({ w: 695.9, h: 300.8, o: [182, 150.4], f: [0, 6.6], nn: [279.6, 6.6], te: [442, 6.6], b: 28.6, bte: 28.4 })
  };
})();
