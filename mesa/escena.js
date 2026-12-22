/*
  LA ESCENA: una mesa de mármol negro con el cartel, un celular con la carta abierta y un café.
  Medidas reales, en centímetros. "x" va a la derecha, "y" hacia arriba y "z" hacia quien mira.

  La usan dos programas distintos, para que coincidan:
    visor.js                     la dibuja en vivo en el celular
    herramientas/mesa3d/horno    calcula en la compu la luz y las fotos, trazando cada rayo
  "pose" va de 0 (cartel pegado en la mesa) a 1 (parado en su base de madera).
*/
const Escena = (() => {
  "use strict";
  const MAT = { mesa: 0, cartel: 1, canto: 2, madera: 3, ranura: 4, loza: 5, cafe: 6, metal: 7, marco: 8, pantalla: 9 };
  const LAMPARA = { x: -12, y: 46, z: 27, radio: 9.5 };
  const MESA = { x: 0, z: -9, radio: 41 };
  const CARTEL = { ancho: 10, alto: 15, x: -4.6, zPlano: 8.6, zParado: -1.6, inclinado: 7, hundido: .6 };
  const BASE = { ancho: 11.6, alto: 2.5, fondo: 4 };

  /* ---------- Piezas ---------- */
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unidad = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // Una superficie de nu x nv cuadros. f(u, v) devuelve { p, n, t }: punto, normal y coordenada de textura
  function superficie(mat, luz, nu, nv, f) {
    const m = { mat, luz, p: [], n: [], t: [], l: [], i: [] };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const q = f(i / nu, j / nv);
      m.p.push(...q.p); m.n.push(...unidad(q.n)); m.t.push(...(q.t || [i / nu, j / nv])); m.l.push(i / nu, j / nv);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      m.i.push(a, b, d, a, d, c);
    }
    return m;
  }
  // Suaviza una línea quebrada cortándole las esquinas
  function suavizar(puntos, veces) {
    for (let k = 0; k < veces; k++) {
      const s = [puntos[0]];
      for (let i = 0; i < puntos.length - 1; i++) {
        const [a, b] = [puntos[i], puntos[i + 1]];
        s.push(a.map((v, c) => v * .75 + b[c] * .25), a.map((v, c) => v * .25 + b[c] * .75));
      }
      s.push(puntos[puntos.length - 1]);
      puntos = s;
    }
    return puntos;
  }
  // Una forma de torno: el perfil [radio, alto] gira alrededor del eje. Recorrido de adentro hacia afuera por arriba
  function torno(mat, luz, vueltas, perfil, [x, y, z], textura) {
    const n = perfil.length - 1, largo = [0];
    for (let i = 1; i <= n; i++) largo.push(largo[i - 1] + Math.hypot(perfil[i][0] - perfil[i - 1][0], perfil[i][1] - perfil[i - 1][1]));
    return superficie(mat, luz, vueltas, n, (u, v) => {
      const k = Math.round(v * n), a = u * Math.PI * 2, [r, h] = perfil[k], p0 = perfil[Math.max(0, k - 1)], p1 = perfil[Math.min(n, k + 1)];
      const dr = p1[0] - p0[0], dh = p1[1] - p0[1], c = Math.cos(a), s = Math.sin(a);
      return { p: [x + r * c, y + h, z + r * s], n: [-dh * c, dr, -dh * s], t: textura ? textura(r * c, r * s) : [u, largo[k] / largo[n]] };
    });
  }
  function disco(mat, luz, [x, y, z], radio, textura) {
    const m = { mat, luz, p: [], n: [], t: [], l: [], i: [] }, N = 96;
    const poner = (dx, dz) => { m.p.push(x + dx, y, z + dz); m.n.push(0, 1, 0); m.t.push(...textura(dx, dz)); m.l.push(dx / radio / 2 + .5, dz / radio / 2 + .5); };
    poner(0, 0);
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; poner(Math.cos(a) * radio, Math.sin(a) * radio); }
    for (let i = 1; i <= N; i++) m.i.push(0, i + 1, i);
    return m;
  }
  // Una placa de esquinas redondeadas con los cantos matados: el celular y la base de madera
  function placa(matBorde, matArriba, luzBorde, luzArriba, { ancho, fondo, alto, esquina, bisel, giro = 0, centro: [x, y, z] }, texturaBorde, texturaArriba) {
    const pasos = 8, borde = [], g = giro * Math.PI / 180, cg = Math.cos(g), sg = Math.sin(g);
    const girar = ([a, b, c]) => [x + a * cg + c * sg, y + b, z - a * sg + c * cg], girarN = ([a, b, c]) => [a * cg + c * sg, b, -a * sg + c * cg];
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sz, q]) => {
      for (let i = 0; i <= pasos; i++) {
        const a = (q + i / pasos) * Math.PI / 2;
        borde.push([sx * (ancho / 2 - esquina), sz * (fondo / 2 - esquina), Math.cos(a), Math.sin(a)]);
      }
    });
    borde.push(borde[0]);
    const perfil = [];
    for (let i = 0; i <= 4; i++) { const a = Math.PI / 2 * (1 - i / 4); perfil.push([Math.cos(a), Math.sin(a), alto - bisel + bisel * Math.sin(a)]); }
    for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 * i / 4; perfil.push([Math.cos(a), Math.sin(a), bisel + bisel * Math.sin(a)]); }
    const largo = [0];
    const en = (k, f) => [borde[k][0] + borde[k][2] * (esquina - bisel + bisel * f), borde[k][1] + borde[k][3] * (esquina - bisel + bisel * f)];
    for (let k = 1; k < borde.length; k++) { const a = en(k - 1, 1), b = en(k, 1); largo.push(largo[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const nu = borde.length - 1, nv = perfil.length - 1;
    const cinta = superficie(matBorde, luzBorde, nu, nv, (u, v) => {
      const k = Math.round(u * nu), q = perfil[Math.round(v * nv)], [px, pz] = en(k, q[0]);
      return { p: girar([px, q[2], pz]), n: girarN([borde[k][2] * q[0], q[1], borde[k][3] * q[0]]), t: texturaBorde ? texturaBorde(largo[k], q[2], px, pz) : [0, 0] };
    });
    const tapa = { mat: matArriba, luz: luzArriba, p: [...girar([0, alto, 0])], n: [0, 1, 0], t: [...texturaArriba(0, 0)], l: [.5, .5], i: [] };
    for (let k = 0; k <= nu; k++) {
      const [px, pz] = en(k, 0);
      tapa.p.push(...girar([px, alto, pz])); tapa.n.push(0, 1, 0); tapa.t.push(...texturaArriba(px, pz)); tapa.l.push(px / ancho + .5, pz / fondo + .5);
      if (k) tapa.i.push(0, k + 1, k);
    }
    return [cinta, tapa];
  }
  // Un caño que sigue una curva, con sección ovalada: el asa
  function tubo(mat, luz, curva, ejeZ, ra, rb, partes) {
    const n = curva.length - 1;
    return superficie(mat, luz, partes, n, (u, v) => {
      const k = Math.round(v * n), t = unidad(resta(curva[Math.min(n, k + 1)], curva[Math.max(0, k - 1)])), lado = unidad(cruz(t, ejeZ)), a = -u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const abre = 1 + .45 * Math.pow(Math.abs(v * 2 - 1), 6); // se ensancha donde se une a la taza
      return { p: curva[k].map((p, i) => p + (lado[i] * ra * c + ejeZ[i] * rb * s) * abre), n: lado.map((l, i) => l * c / ra + ejeZ[i] * s / rb) };
    });
  }
  function cuchara(mat, luz, [x, y, z], giro) {
    const g = giro * Math.PI / 180, cg = Math.cos(g), sg = Math.sin(g), L = 12.8, corte = .7;
    // El mango se afina hacia el cuello y se abre de a poco en la pala, sin escalón
    const pala = (t) => (t < .6 ? 0 : t < .84 ? Math.pow(Math.sin((t - .6) / .24 * Math.PI / 2), 1.7) : Math.sqrt(Math.max(0, 1 - Math.pow((t - .84) / .16, 2))));
    const medio = (t) => Math.hypot((.2 + .2 * Math.pow(Math.max(0, 1 - t / corte), 1.6)) * Math.sqrt(1 - Math.pow(1 - Math.min(1, t / .03), 2)) * (t < .84 ? 1 : pala(t)), 1.4 * pala(t));
    const punto = (t, s) => {
      const w = Math.max(medio(t), .02), hueco = .5 * Math.pow(pala(t), 1.4);
      const a = s * w, l = (t - .5) * L, h = .55 * Math.pow(Math.max(0, .62 - t), 2) * 2.2 - hueco * (1 - s * s) + .08 * (1 - s * s) * (1 - pala(t)) + .12;
      return [x + a * cg + l * sg, y + h, z - a * sg + l * cg];
    };
    return superficie(mat, luz, 8, 90, (u, v) => {
      // Más puntos en las dos puntas, para que salgan redondas
      const punta = (q) => .03 * (1 - Math.cos(q / .12 * Math.PI / 2)), s = u * 2 - 1, t = Math.min(.9995, Math.max(.0005, v < .12 ? punta(v) : v > .88 ? 1 - punta(1 - v) : .03 + (v - .12) / .76 * .94)), e = .002;
      return { p: punto(t, s), n: cruz(resta(punto(Math.min(.9998, t + e), s), punto(t - Math.min(e, t), s)), resta(punto(t, Math.min(1, s + .01)), punto(t, Math.max(-1, s - .01)))) };
    });
  }
  const transformar = (m, f, fn) => {
    const s = { ...m, p: [], n: [] };
    for (let i = 0; i < m.p.length; i += 3) { s.p.push(...f(m.p.slice(i, i + 3))); s.n.push(...fn(m.n.slice(i, i + 3))); }
    return s;
  };

  /* ---------- Armado ---------- */
  const marmol = (x, z) => [x / 60 + .42, z / 45 + .12];
  function fijos() {
    const TAZA = [8.2, .75, -11.6], gz = 62 * Math.PI / 180, dir = [Math.cos(gz), 0, Math.sin(gz)], eje = [-dir[2], 0, dir[0]];
    const taza = suavizar([[.01, .62], [1.7, .62], [3, 1.2], [3.95, 3], [4.3, 5], [4.36, 5.95], [4.42, 6.12], [4.58, 6.12], [4.63, 5.95], [4.58, 5], [4.25, 2.9], [3.3, 1], [2.55, .5], [2.44, .26], [2.42, 0]], 2);
    const plato = suavizar([[.01, .75], [2.7, .75], [2.9, .9], [3.4, .97], [5.2, 1.14], [7, 1.7], [7.6, 1.95], [7.76, 1.9], [7.6, 1.75], [6.9, 1.42], [5, .74], [4.4, .4], [4.3, 0]], 2);
    const curva = suavizar([[4.3, 4.95], [5.4, 5.5], [6.9, 5.1], [7, 3.7], [5.8, 2.4], [3.75, 1.95]], 3).map(([r, h]) => [TAZA[0] + dir[0] * r, TAZA[1] + h, TAZA[2] + dir[2] * r]);
    return {
      mesa: [disco(MAT.mesa, "mesa", [MESA.x, 0, MESA.z], MESA.radio - .25, (dx, dz) => marmol(dx + MESA.x, dz + MESA.z)),
        torno(MAT.mesa, [256, 12], 128, [[MESA.radio - .25, 0], [MESA.radio - .07, -.07], [MESA.radio, -.25], [MESA.radio, -2.4]], [MESA.x, 0, MESA.z], (x, z) => marmol(x + MESA.x, z + MESA.z))],
      cosas: [
        torno(MAT.loza, [320, 150], 72, taza, TAZA),
        disco(MAT.cafe, [80, 80], [TAZA[0], TAZA[1] + 5.2, TAZA[2]], 4.31, (dx, dz) => { const g = .9, c = Math.cos(g), s = Math.sin(g), r = 4.31 * 2; return [(dx * c + dz * s) / r + .5, (-dx * s + dz * c) / r + .5]; }),
        torno(MAT.loza, [384, 110], 88, plato, [TAZA[0], 0, TAZA[2]]),
        tubo(MAT.loza, [48, 72], curva, eje, .34, .56, 14),
        cuchara(MAT.metal, [24, 180], [TAZA[0] - 5.5, 1.93, TAZA[2] - .8], 14),
        ...placa(MAT.marco, MAT.pantalla, [256, 20], [72, 150], { ancho: 7.1, fondo: 14.75, alto: .78, esquina: 1.12, bisel: .13, giro: -11, centro: [6.4, 0, 3.4] }, null, (px, pz) => [px / 7.1 + .5, pz / 14.75 + .5])
      ]
    };
  }
  // El cartel, en sus propias coordenadas: el borde de abajo en y = 0, mirando a +z
  function cartel() {
    const { ancho: a, alto: h } = CARTEL, e = .03;
    const cara = (s) => superficie(MAT.cartel, [100, 150], 1, 1, (u, v) => ({ p: [(u - .5) * a * s, (1 - v) * h, e * s], n: [0, 0, s], t: [u, v] }));
    const canto = (p0, p1, n) => superficie(MAT.canto, [12, 60], 1, 1, (u, v) => ({ p: [p0[0] + (p1[0] - p0[0]) * v, p0[1] + (p1[1] - p0[1]) * v, (u - .5) * 2 * e], n }));
    return [cara(1), cara(-1), canto([a / 2, h], [a / 2, 0], [1, 0, 0]), canto([-a / 2, 0], [-a / 2, h], [-1, 0, 0]), canto([-a / 2, h], [a / 2, h], [0, 1, 0])];
  }
  function base() {
    const { ancho, alto, fondo } = BASE, tex = (a, b) => [a / 15 + .5, b / 3 + .5];
    const ranura = superficie(MAT.ranura, [16, 16], 1, 1, (u, v) => ({ p: [(u - .5) * (CARTEL.ancho + .24), alto + .004, (v - .5) * .3 - .06], n: [0, 1, 0] }));
    return [...placa(MAT.madera, MAT.madera, [256, 40], [128, 48], { ancho, fondo, alto, esquina: .16, bisel: .1, centro: [0, 0, 0] }, (l, y) => tex(l - ancho / 2, y - alto / 2), (px, pz) => tex(px, pz * .7)), ranura];
  }
  const mezclar = (a, b, s) => a + (b - a) * s;
  function lugarCartel(s) {
    const a = mezclar(90, CARTEL.inclinado, s) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    const o = [CARTEL.x, mezclar(-.012, BASE.alto - CARTEL.hundido, s), mezclar(CARTEL.zPlano, CARTEL.zParado, s)];
    return { o, c, n }; // y' = y·c + z·n     z' = -y·n + z·c
  }
  const lugarBase = (s) => [CARTEL.x, (s - 1) * (BASE.alto + .4), CARTEL.zParado - .25];

  // Todas las mallas ya puestas en su lugar, para trazar rayos
  function armar(s) {
    const f = fijos(), q = lugarCartel(s), b = lugarBase(s);
    return [...f.mesa, ...f.cosas,
      ...cartel().map((m) => transformar(m, ([x, y, z]) => [q.o[0] + x, q.o[1] + y * q.c + z * q.n, q.o[2] - y * q.n + z * q.c], ([x, y, z]) => [x, y * q.c + z * q.n, -y * q.n + z * q.c])),
      ...(s > 0 ? base().map((m) => transformar(m, ([x, y, z]) => [b[0] + x, b[1] + y, b[2] + z], (n) => n)) : base().map((m) => ({ ...m, afuera: true })))];
  }

  /* Cada pieza (menos la mesa, que tiene su propia imagen) recibe un rincón del mismo mapa de luz */
  function repartirLuz(mallas, ancho) {
    let x = 0, y = 0, fila = 0;
    const orden = mallas.filter((m) => m.luz !== "mesa").sort((a, b) => b.luz[1] - a.luz[1]);
    for (const m of orden) {
      const [w, h] = m.luz;
      if (x + w + 2 > ancho) { x = 0; y += fila; fila = 0; }
      m.lugar = [x + 1, y + 1, w, h];
      x += w + 2; fila = Math.max(fila, h + 2);
    }
    const alto = Math.ceil((y + fila) / 4) * 4;
    for (const m of mallas) {
      if (m.luz === "mesa") continue;
      const [lx, ly, w, h] = m.lugar;
      m.l = m.l.map((v, i) => (i % 2 ? (ly + .5 + v * (h - 1)) / alto : (lx + .5 + v * (w - 1)) / ancho));
    }
    return alto;
  }

  /* Encuadres: hacia dónde se mira, desde qué lado, con qué altura y a qué distancia */
  const VISTAS = [
    { mira: [1.5, .4, -2.2], giro: -4, alza: 53, lejos: 65, lente: 28 },
    { mira: [.9, 6.1, -3.4], giro: 9, alza: 18, lejos: 63, lente: 28 }
  ];
  return { MAT, LAMPARA, MESA, CARTEL, BASE, VISTAS, fijos, cartel, base, lugarCartel, lugarBase, armar, repartirLuz };
})();
