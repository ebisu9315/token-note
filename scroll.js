// 指を離したあとの勢い、端での跳ね返り、画面の端に出る半透明の位置の印
import { coast, rubber, unrubber } from './core.js';

const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));

// a = app.js の道具 { view, bounds() → { x: [下限, 上限], y: [下限, 上限], W, H }, draw() = 動いている間の絵, rest() = 止まったとき, label() = 印の横に出す文字 }
export function scroller(a) {
  const { view } = a, bars = { x: $('scrollX'), y: $('scrollY') }, where = $('where');
  let raf = 0, hide = 0, v = [0, 0], from = { x: 0, y: 0 }, held = null, carry = [0, 0], arrived = null;

  function stop() { const was = !!raf; cancelAnimationFrame(raf); raf = 0; arrived?.(); arrived = null; return was; }
  // step(経過ミリ秒) が真を返す間、毎コマ描く
  function loop(step) {
    let last = 0;
    const tick = now => {
      const more = step(last ? Math.min(34, now - last) : 16);
      last = now;
      raf = more ? requestAnimationFrame(tick) : 0;
      if (more) a.draw(); else a.rest();
    };
    stop(); raf = requestAnimationFrame(tick);
  }

  // ---------- 位置の印 ----------
  const long = (size, all) => Math.max(44, size * size / all);
  function place() { // いまの位置に合わせる。出ていないときは何もしない
    if (!where.classList.contains('on')) return;
    const b = a.bounds();
    for (const [k, size] of [['x', b.W], ['y', b.H]]) {
      const [lo, hi] = b[k], span = hi - lo, el = bars[k];
      el.hidden = span < 2;
      if (el.hidden) continue;
      const over = Math.max(0, view[k] - hi, lo - view[k]), l = Math.max(12, long(size - 12, span + size) - over), p = 6 + (hi - clamp(view[k], [lo, hi])) / span * (size - 12 - l);
      el.style[k === 'x' ? 'width' : 'height'] = `${l}px`;
      el.style.transform = k === 'x' ? `translateX(${p}px)` : `translateY(${p}px)`;
      if (k === 'y') where.style.transform = held ? `translateY(${Math.max(6, Math.min(size - 38, p + l / 2 - 16))}px)` : ''; // ふだんは左上。印をつまんでいる間は、指の横
    }
    const text = a.label();
    where.textContent = text; where.hidden = !text; where.classList.toggle('by', !!held);
  }
  function flash(ms = 900) { // 印を出し、しばらくして消す
    for (const el of [bars.x, bars.y, where]) el.classList.add('on');
    clearTimeout(hide);
    if (!held) hide = setTimeout(() => { for (const el of [bars.x, bars.y, where]) el.classList.remove('on'); }, ms);
    place();
  }
  const grabs = (x, y) => { // 印を指でつまめるか
    if (!bars.y.classList.contains('on') || bars.y.hidden) return false;
    const r = bars.y.getBoundingClientRect(), s = bars.y.parentElement.getBoundingClientRect();
    return x + s.left > r.left - 26 && y + s.top > r.top - 14 && y + s.top < r.bottom + 14;
  };
  function hold(y) { stop(); held = { y, at: view.y }; bars.y.classList.add('held'); flash(); }
  function slide(y) {
    const { y: range, H } = a.bounds(), span = range[1] - range[0];
    view.y = clamp(held.at - (y - held.y) * span / Math.max(1, H - 12 - long(H - 12, span + H)), range);
  }
  function drop() { held = null; bars.y.classList.remove('held'); flash(); a.rest(); }

  return {
    place, flash, stop, grabs, hold, slide, drop,
    get moving() { return !!raf; },
    get held() { return !!held; },
    // 触れたところから動かし始める。滑っている途中に続けて払うと、勢いが足される
    start() {
      carry = stop() ? v : [0, 0];
      const b = a.bounds();
      for (const [k, size] of [['x', b.W], ['y', b.H]]) { // 跳ね返っている途中でも、つかんだ所から続ける
        const [lo, hi] = b[k], p = view[k];
        from[k] = p > hi ? hi + unrubber(p - hi, size) : p < lo ? lo - unrubber(lo - p, size) : p;
      }
      return { ...from };
    },
    drag(x, y) { // 端を越えた分は重くする。紙が画面に収まる向きには動かさない
      const b = a.bounds();
      for (const [k, p, size] of [['x', x, b.W], ['y', y, b.H]]) {
        const [lo, hi] = b[k];
        view[k] = k === 'x' && hi === lo ? hi : p > hi ? hi + rubber(p - hi, size) : p < lo ? lo - rubber(lo - p, size) : p;
      }
      flash();
    },
    fling(vx, vy, quick) {
      v = [vx, vy].map((n, i) => (quick && n * carry[i] > 0 ? Math.max(-8, Math.min(8, n + carry[i] * 0.6)) : n));
      loop(dt => {
        const b = a.bounds();
        let more = false;
        ['x', 'y'].forEach((k, i) => {
          [view[k], v[i]] = coast(view[k], v[i], b[k], dt);
          const to = clamp(view[k], b[k]);
          if (Math.abs(v[i]) < 0.02 && Math.abs(to - view[k]) < 0.5) { view[k] = to; v[i] = 0; } else more = true;
        });
        flash();
        return more;
      });
    },
    glide(y) { // なめらかに y まで動かす。着いたとき、または途中で止められたときに終わる
      const y0 = view.y;
      let t = still.matches ? 1 : 0;
      y = clamp(y, a.bounds().y);
      loop(dt => { t = Math.min(1, t + dt / 340); view.y = y0 + (y - y0) * (1 - (1 - t) ** 3); flash(); if (t === 1) { arrived?.(true); arrived = null; } return t < 1; });
      return new Promise(ok => { arrived = ok; });
    },
    settle() { const was = stop(), b = a.bounds(); view.x = clamp(view.x, b.x); view.y = clamp(view.y, b.y); return was; }, // その場で止めて、端の内側に収める
  };
}
