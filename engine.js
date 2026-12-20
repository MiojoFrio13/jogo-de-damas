// Motor de damas brasileiras: tabuleiro 8x8, captura obrigatória pela maioria,
// peças comuns capturam para trás, dama voa, peça só vira dama se terminar o lance na última linha.
// Casas: índice r*8+c (r=0 é o topo). Brancas embaixo, sobem. 1/2 = peça/dama branca, -1/-2 = pretas.
(function (root) {
  const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const sgn = p => (p > 0 ? 1 : p < 0 ? -1 : 0);
  const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

  function initial() {
    const b = new Array(64).fill(0);
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++)
        if ((r + c) % 2 === 1) {
          if (r < 3) b[r * 8 + c] = -1;
          else if (r > 4) b[r * 8 + c] = 1;
        }
    return b;
  }

  function capDFS(b, pos, p, s, path, caps, out) {
    const r = pos >> 3, c = pos & 7;
    const king = Math.abs(p) === 2;
    let found = false;
    for (const [dr, dc] of DIRS) {
      if (!king) {
        const r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
        if (!inB(r2, c2)) continue;
        const i1 = r1 * 8 + c1, i2 = r2 * 8 + c2;
        if (sgn(b[i1]) === -s && !caps.includes(i1) && b[i2] === 0) {
          found = true;
          capDFS(b, i2, p, s, path.concat(i2), caps.concat(i1), out);
        }
      } else {
        let rr = r + dr, cc = c + dc;
        while (inB(rr, cc) && b[rr * 8 + cc] === 0) { rr += dr; cc += dc; }
        if (!inB(rr, cc)) continue;
        const hit = rr * 8 + cc;
        if (sgn(b[hit]) !== -s || caps.includes(hit)) continue;
        let lr = rr + dr, lc = cc + dc;
        while (inB(lr, lc) && b[lr * 8 + lc] === 0) {
          found = true;
          const li = lr * 8 + lc;
          capDFS(b, li, p, s, path.concat(li), caps.concat(hit), out);
          lr += dr; lc += dc;
        }
      }
    }
    if (!found && caps.length) out.push({ path: path.slice(), captured: caps.slice() });
  }

  function promoteRow(s) { return s === 1 ? 0 : 7; }

  function finish(b, m, p, s) {
    const to = m.path[m.path.length - 1];
    m.from = m.path[0];
    m.to = to;
    m.piece = p;
    m.promote = Math.abs(p) === 1 && (to >> 3) === promoteRow(s);
    return m;
  }

  // Todos os lances legais do lado s (1 brancas, -1 pretas).
  function genMoves(b, s) {
    const caps = [];
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (sgn(p) !== s) continue;
      b[i] = 0;
      const out = [];
      capDFS(b, i, p, s, [i], [], out);
      b[i] = p;
      for (const m of out) caps.push(finish(b, m, p, s));
    }
    if (caps.length) {
      const max = Math.max(...caps.map(m => m.captured.length));
      return caps.filter(m => m.captured.length === max);
    }
    const moves = [];
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (sgn(p) !== s) continue;
      const r = i >> 3, c = i & 7;
      for (const [dr, dc] of DIRS) {
        if (Math.abs(p) === 1) {
          if (dr !== -s) continue; // peça comum só anda para a frente
          const rr = r + dr, cc = c + dc;
          if (inB(rr, cc) && b[rr * 8 + cc] === 0) moves.push(finish(b, { path: [i, rr * 8 + cc], captured: [] }, p, s));
        } else {
          let rr = r + dr, cc = c + dc;
          while (inB(rr, cc) && b[rr * 8 + cc] === 0) {
            moves.push(finish(b, { path: [i, rr * 8 + cc], captured: [] }, p, s));
            rr += dr; cc += dc;
          }
        }
      }
    }
    return moves;
  }

  function apply(b, m) {
    const nb = b.slice();
    const p = nb[m.from];
    nb[m.from] = 0;
    for (const c of m.captured) nb[c] = 0;
    nb[m.to] = m.promote ? p * 2 : p;
    return nb;
  }

  const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
  const notation = m => m.captured.length ? m.path.map(sqName).join('x') : sqName(m.from) + '-' + sqName(m.to);

  // ---------- IA ----------
  function evaluate(b, s) {
    let score = 0, wm = 0, bm = 0;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const r = i >> 3, c = i & 7;
      const side = sgn(p);
      let v;
      if (Math.abs(p) === 2) {
        v = 330;
        if ((r === c) || (r + c === 7)) v += 12; // diagonais longas
      } else {
        const adv = side === 1 ? 7 - r : r;
        v = 100 + adv * adv * 1.2;
        if (adv === 0) v += 8; // guarda da última linha
        if (c >= 2 && c <= 5 && r >= 2 && r <= 5) v += 6;
        if (c === 0 || c === 7) v -= 3;
      }
      score += side * v;
      if (side === 1) wm++; else bm++;
    }
    // Com vantagem, trocar peças é bom.
    const total = wm + bm;
    if (total) score += (wm - bm) * (24 - total) * 3;
    return score * s;
  }

  function orderMoves(ms) {
    return ms.sort((a, b) => (b.captured.length - a.captured.length) || ((b.promote ? 1 : 0) - (a.promote ? 1 : 0)));
  }

  function search(b, s, depth, alpha, beta, ply, ctx, ext) {
    if ((++ctx.nodes & 1023) === 0 && performance.now() > ctx.deadline) ctx.stop = true;
    if (ctx.stop) return 0;
    const ms = genMoves(b, s);
    if (!ms.length) return -100000 + ply;
    const forced = ms[0].captured.length > 0;
    if (depth <= 0 && !(forced && ext < 8)) return evaluate(b, s);
    const nd = depth <= 0 ? 0 : depth - 1;
    const nExt = depth <= 0 ? ext + 1 : ext;
    orderMoves(ms);
    let best = -Infinity;
    for (const m of ms) {
      const v = -search(apply(b, m), -s, ms.length === 1 && depth > 0 ? depth : nd, -beta, -alpha, ply + 1, ctx, nExt);
      if (ctx.stop) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  // level: 0 fácil, 1 médio, 2 difícil
  function bestMove(b, s, level, rand = Math.random) {
    const ms = genMoves(b, s);
    if (!ms.length) return null;
    if (ms.length === 1) return ms[0];
    const cfg = [{ d: 2, t: 150, noise: 90 }, { d: 5, t: 500, noise: 12 }, { d: 14, t: 1100, noise: 0 }][level] || { d: 5, t: 500, noise: 12 };
    const ctx = { nodes: 0, deadline: performance.now() + cfg.t, stop: false };
    let best = ms[0], scored = ms.map(m => ({ m, v: 0 }));
    for (let d = 1; d <= cfg.d; d++) {
      const cur = [];
      let alpha = -Infinity;
      orderMoves(ms);
      // move a melhor da iteração anterior para a frente
      ms.sort((x, y) => (y === best) - (x === best));
      for (const m of ms) {
        const v = -search(apply(b, m), -s, d - 1, -Infinity, cfg.noise ? Infinity : -alpha, 1, ctx, 0);
        if (ctx.stop) break;
        cur.push({ m, v });
        if (v > alpha) alpha = v;
      }
      if (ctx.stop && cur.length < ms.length) break;
      scored = cur;
      best = cur.reduce((a, x) => (x.v > a.v ? x : a)).m;
    }
    if (cfg.noise) {
      let pick = null, pv = -Infinity;
      for (const x of scored) {
        const v = x.v + (rand() - 0.5) * 2 * cfg.noise;
        if (v > pv) { pv = v; pick = x.m; }
      }
      return pick || best;
    }
    return best;
  }

  const api = { initial, genMoves, apply, bestMove, evaluate, sqName, notation, sgn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Damas = api;
})(typeof window !== 'undefined' ? window : globalThis);
