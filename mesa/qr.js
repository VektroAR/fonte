/*
  Generador de códigos QR (norma ISO/IEC 18004), sin servicios externos: funciona sin internet y no manda la dirección a nadie.
  codigoQR(texto, minimo) devuelve { lado, oscuro(x, y), version, nivel }.
  Niveles de corrección: L 7 %, M 15 %, Q 25 %, H 30 %. Parte del mínimo pedido y usa el más alto que entre en el mismo tamaño:
  para algo pegado en una mesa conviene Q o H, así se sigue leyendo con rayones y manchas.
*/
const codigoQR = (() => {
  "use strict";
  // Por versión (1 a 10): códigos de corrección por bloque y cantidad de bloques
  const NIVELES = [
    { n: "L", bits: 1, ecc: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], bloques: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4] },
    { n: "M", bits: 0, ecc: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], bloques: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5] },
    { n: "Q", bits: 3, ecc: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24], bloques: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8] },
    { n: "H", bits: 2, ecc: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28], bloques: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8] }
  ];
  const MASCARAS = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0
  ];
  const bit = (n, i) => ((n >>> i) & 1) === 1;

  function modulosLibres(v) {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; }
    return r;
  }
  const codigosDeDatos = (v, nivel) => Math.floor(modulosLibres(v) / 8) - nivel.ecc[v - 1] * nivel.bloques[v - 1];

  /* ---------- Reed-Solomon ---------- */
  function por(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
  function divisor(grado) {
    const r = new Array(grado).fill(0);
    r[grado - 1] = 1;
    let raiz = 1;
    for (let i = 0; i < grado; i++) {
      for (let j = 0; j < grado; j++) { r[j] = por(r[j], raiz); if (j + 1 < grado) r[j] ^= r[j + 1]; }
      raiz = por(raiz, 2);
    }
    return r;
  }
  function resto(datos, div) {
    const r = div.map(() => 0);
    for (const b of datos) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= por(c, f); }); }
    return r;
  }

  /* ---------- Datos ---------- */
  function empaquetar(bytes, v, nivel) {
    const bits = [], poner = (n, largo) => { for (let i = largo - 1; i >= 0; i--) bits.push((n >>> i) & 1); }, total = codigosDeDatos(v, nivel) * 8;
    poner(4, 4); // modo byte
    poner(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach((b) => poner(b, 8));
    poner(0, Math.min(4, total - bits.length));
    poner(0, (8 - bits.length % 8) % 8);
    for (let r = 0xEC; bits.length < total; r ^= 0xEC ^ 0x11) poner(r, 8);
    const datos = [];
    for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(""), 2));

    // Se parten en bloques, cada uno con su corrección, y se intercalan
    const nb = nivel.bloques[v - 1], ne = nivel.ecc[v - 1], crudos = Math.floor(modulosLibres(v) / 8), cortos = nb - crudos % nb, largo = Math.floor(crudos / nb), div = divisor(ne);
    const bloques = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = datos.slice(k, k + largo - ne + (i < cortos ? 0 : 1));
      k += d.length;
      const e = resto(d, div);
      if (i < cortos) d.push(null);
      bloques.push(d.concat(e));
    }
    const salida = [];
    for (let i = 0; i < bloques[0].length; i++) for (const b of bloques) if (b[i] !== null) salida.push(b[i]);
    return salida;
  }

  /* ---------- Matriz ---------- */
  function dibujar(codigos, v, nivel) {
    const lado = v * 4 + 17, m = Array.from({ length: lado }, () => new Array(lado).fill(false)), fijo = m.map((f) => f.slice());
    const poner = (x, y, o) => { m[y][x] = o; fijo[y][x] = true; };
    for (let i = 0; i < lado; i++) { poner(6, i, i % 2 === 0); poner(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [lado - 4, 3], [3, lado - 4]]) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy, r = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && y >= 0 && x < lado && y < lado) poner(x, y, r !== 2 && r !== 4);
      }
    }
    const guias = [];
    if (v > 1) {
      const n = Math.floor(v / 7) + 2, paso = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
      for (let p = lado - 7; guias.length < n - 1; p -= paso) guias.unshift(p);
      guias.unshift(6);
    }
    guias.forEach((x, i) => guias.forEach((y, j) => {
      const u = guias.length - 1;
      if ((i === 0 && j === 0) || (i === 0 && j === u) || (i === u && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poner(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const formato = (mascara) => {
      const d = (nivel.bits << 3) | mascara;
      let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) poner(8, i, bit(b, i));
      poner(8, 7, bit(b, 6)); poner(8, 8, bit(b, 7)); poner(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) poner(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) poner(lado - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) poner(8, lado - 15 + i, bit(b, i));
      poner(8, lado - 8, true);
    };
    formato(0);
    if (v >= 7) {
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const x = lado - 11 + i % 3, y = Math.floor(i / 3); poner(x, y, bit(b, i)); poner(y, x, bit(b, i)); }
    }
    // Los datos suben y bajan de a dos columnas, de derecha a izquierda
    let k = 0;
    for (let der = lado - 1; der >= 1; der -= 2) {
      if (der === 6) der = 5;
      for (let i = 0; i < lado; i++) for (let j = 0; j < 2; j++) {
        const x = der - j, y = ((der + 1) & 2) === 0 ? lado - 1 - i : i;
        if (!fijo[y][x] && k < codigos.length * 8) { m[y][x] = bit(codigos[k >>> 3], 7 - (k & 7)); k++; }
      }
    }
    // Se prueban las ocho máscaras y queda la más fácil de leer
    const enmascarar = (f) => { for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (!fijo[y][x] && f(x, y)) m[y][x] = !m[y][x]; };
    let mejor = 0, menos = Infinity;
    MASCARAS.forEach((f, i) => { formato(i); enmascarar(f); const c = castigo(m, lado); if (c < menos) { menos = c; mejor = i; } enmascarar(f); });
    formato(mejor);
    enmascarar(MASCARAS[mejor]);
    return m;
  }
  function castigo(m, lado) {
    let total = 0, oscuros = 0;
    const linea = (leer) => {
      let tanda = 1;
      for (let i = 1; i <= lado; i++) { if (i < lado && leer(i) === leer(i - 1)) tanda++; else { if (tanda >= 5) total += tanda - 2; tanda = 1; } }
      const patron = [1, 0, 1, 1, 1, 0, 1];
      for (let i = 0; i + 7 <= lado; i++) {
        if (!patron.every((p, j) => leer(i + j) === !!p)) continue;
        const claro = (a, b) => { for (let j = a; j < b; j++) if (j >= 0 && j < lado && leer(j)) return false; return true; };
        if (claro(i - 4, i)) total += 40;
        if (claro(i + 7, i + 11)) total += 40;
      }
    };
    for (let i = 0; i < lado; i++) { linea((j) => m[i][j]); linea((j) => m[j][i]); }
    for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
      if (m[y][x]) oscuros++;
      if (x + 1 < lado && y + 1 < lado && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) total += 3;
    }
    return total + Math.floor(Math.abs(oscuros * 20 - lado * lado * 10) / (lado * lado)) * 10;
  }

  return (texto, minimo = "M") => {
    const bytes = [...new TextEncoder().encode(texto)];
    const entra = (v, nivel) => 4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= codigosDeDatos(v, nivel) * 8;
    let v = 1;
    const piso = NIVELES.find((n) => n.n === minimo) || NIVELES[1];
    while (v <= 10 && !entra(v, piso)) v++;
    if (v > 10) throw new Error("La dirección es demasiado larga para un código fácil de leer");
    const nivel = [...NIVELES].reverse().find((n) => entra(v, n));
    const m = dibujar(empaquetar(bytes, v, nivel), v, nivel), lado = m.length;
    return { lado, version: v, nivel: nivel.n, oscuro: (x, y) => x >= 0 && y >= 0 && x < lado && y < lado && m[y][x] };
  };
})();
