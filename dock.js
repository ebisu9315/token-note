// 道具バー。つまんで動かすと、いちばん近い端（上・左・右・下）に付く
const $ = id => document.getElementById(id);
export const SIDES = { top: '上', left: '左', right: '右', bottom: '下' };
const still = matchMedia('(prefers-reduced-motion:reduce)');

export function dock() {
  const box = $('tools'), note = $('note'), zone = $('dockZone');
  const side = () => note.dataset.dock;
  function put(to) {
    const a = box.getBoundingClientRect();
    box.style.transform = '';
    note.dataset.dock = to;
    try { localStorage.dock = to; } catch {}
    const b = box.getBoundingClientRect();
    if (!still.matches && a.width) box.animate([{ transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px,${a.y + a.height / 2 - b.y - b.height / 2}px)`, opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  note.dataset.dock = Object.hasOwn(SIDES, localStorage.dock) ? localStorage.dock : 'top';

  let d = null; // つかんでいる指 { id, x, y, free = どの向きへも動かせる, on = 動かし始めた, to }
  box.addEventListener('pointerdown', e => {
    if (d || (e.pointerType === 'mouse' && e.button)) return;
    const b = e.target.closest('button');
    d = { id: e.pointerId, x: e.clientX, y: e.clientY, free: !b || b.id === 'grip', on: false, to: side() };
  });
  box.addEventListener('pointermove', e => {
    if (e.pointerId !== d?.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y, tall = side() === 'left' || side() === 'right';
    if (!d.on) {
      // 道具の上からでも、バーから離す向きへ引けば動く。バーに沿った動きは、道具を選ぶときの手ぶれとみなす
      const away = tall ? Math.abs(dx) - Math.abs(dy) : Math.abs(dy) - Math.abs(dx);
      if (Math.hypot(dx, dy) < (d.free ? 8 : 18) || (!d.free && away < 0)) return;
      d.on = true;
      box.setPointerCapture(e.pointerId);
      const b = box.getBoundingClientRect();
      Object.assign(d, { tall, cx: b.left + b.width / 2, cy: b.top + b.height / 2, z: Math.min(1, 620 / Math.max(b.width, b.height)) }); // 小さくまとめて、指の下に置く
      box.classList.add('lift');
      box.querySelector('.press')?.classList.remove('press');
      zone.hidden = false;
    }
    const r = note.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    d.to = Object.entries({ top: y, left: x, right: 1 - x, bottom: 1 - y }).sort((a, b) => a[1] - b[1])[0][0];
    zone.dataset.side = d.to;
    box.style.transform = `translate(${e.clientX - d.cx}px,${e.clientY - d.cy}px) scale(${d.z}) rotate(${d.tall === (d.to === 'left' || d.to === 'right') ? 0 : 90}deg)`;
  });
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, e => {
    if (e.pointerId !== d?.id) return;
    const { on, to } = d;
    d = null;
    if (!on) return;
    box.classList.remove('lift');
    zone.hidden = true;
    put(type === 'pointerup' ? to : side());
    const eat = c => { c.stopPropagation(); c.preventDefault(); }; // 離した所のボタンを押したことにしない
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', eat, { capture: true }), 60);
  });
  return { side, put };
}
