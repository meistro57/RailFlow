// filename: web/js/plan2d.js
// Plan view drawn like a shop drawing: SVG, pan / zoom, dimension strings,
// post marks, gate swings. Click a run to select it.

import { ftIn, esc } from './util.js';

const NS = 'http://www.w3.org/2000/svg';
const FILL = { concrete: 'var(--pl-concrete)', deck: 'var(--pl-deck)', wood: 'none', wall: 'var(--pl-wall)' };

export class PlanView {
  constructor(el, { onPick, onDimEdit } = {}) {
    this.el = el; this.onPick = onPick; this.onDimEdit = onDimEdit;
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('role', 'img'); this.svg.setAttribute('aria-label', 'Plan view of the railing layout');
    el.appendChild(this.svg);
    this.vb = { x: -60, y: -60, w: 400, h: 300 };
    this.userMoved = false; this.sel = null;
    const style = document.createElement('style');
    style.textContent = `
      #${el.id} svg { --pl-concrete: light-dark(#e6e4e0,#2a2c2f); --pl-deck: light-dark(#efe2d2,#352b22); --pl-wall: light-dark(#cfd3d8,#33383f);
        --pl-ink: light-dark(#15181c,#e8eaed); --pl-ink2: light-dark(#6b737d,#8d959f); --pl-blue: light-dark(#2b6cb0,#6aa6e6); --pl-grid: light-dark(#e7eaed,#1f2328); --pl-grid2: light-dark(#d6dade,#2a2f35); background: light-dark(#fbfbfc,#131518); }
      #${el.id} .rail { fill: none; stroke: var(--pl-ink); stroke-linecap: round; stroke-linejoin: round; cursor: pointer; }
      #${el.id} .rail.hr { stroke-dasharray: 6 4; }
      #${el.id} .rail.on { stroke: #e0592a; }
      #${el.id} .hit { fill: none; stroke: transparent; cursor: pointer; }
      #${el.id} .post { fill: var(--pl-ink); }
      #${el.id} .dim { stroke: var(--pl-blue); fill: none; }
      #${el.id} .dimt { fill: var(--pl-blue); font-family: 'Barlow SC', 'Barlow', sans-serif; font-weight: 600; cursor: pointer; }
      #${el.id} .lbl { fill: var(--pl-ink2); font-family: 'Barlow SC', 'Barlow', sans-serif; font-weight: 600; }
      #${el.id} .ctx { stroke: var(--pl-ink2); }
      #${el.id} .gate { stroke: #e0592a; fill: none; }`;
    el.appendChild(style);

    let drag = null;
    this.svg.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, vb: { ...this.vb }, moved: false }; this.svg.setPointerCapture(e.pointerId); });
    this.svg.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const k = this.vb.w / this.cw();
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 3) drag.moved = true;
      if (drag.moved) { this.vb.x = drag.vb.x - dx * k; this.vb.y = drag.vb.y - dy * k; this.userMoved = true; this.applyVB(); }
    });
    this.svg.addEventListener('pointerup', (e) => {
      if (drag && !drag.moved) {
        if (e.target.closest?.('[data-dim]')) { drag = null; return; } // double-clicking a dimension edits it
        const t = e.target.closest?.('[data-path]'); this.onPick?.(t ? { path: t.dataset.path, leg: +t.dataset.leg } : null);
      }
      drag = null;
    });
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = this.svg.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      const z = Math.exp(e.deltaY * 0.0015);
      const nw = Math.min(20000, Math.max(24, this.vb.w * z)), nh = nw * (this.vb.h / this.vb.w);
      this.vb.x += (this.vb.w - nw) * fx; this.vb.y += (this.vb.h - nh) * fy; this.vb.w = nw; this.vb.h = nh;
      this.userMoved = true; this.redraw();
    }, { passive: false });
    this.svg.addEventListener('dblclick', (e) => {
      const t = e.target.closest?.('[data-dim]');
      const dm = t && this.model?.dims.find((d) => d.path === t.dataset.dim && d.leg === +t.dataset.leg);
      if (dm && this.onDimEdit) { e.preventDefault(); this.onDimEdit(dm); return; }
      this.userMoved = false; this.fit(); this.redraw();
    });
    this.ro = new ResizeObserver(() => { this.fit(!this.userMoved); this.redraw(); }); this.ro.observe(el);
  }

  update(model, project, { refit = false } = {}) {
    this.model = model; this.project = project;
    if (refit) this.userMoved = false;
    this.fit(!this.userMoved); this.redraw();
  }
  setSelection(sel) { this.sel = sel; this.redraw(); }

  bounds() {
    const m = this.model; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const L of m?.legs || []) { add(L.A[0], L.A[1]); add(L.B[0], L.B[1]); }
    for (const c of m?.context || []) if (c.mat !== 'wall') { add(c.x0, c.y0); add(c.x1, c.y1); }
    if (!isFinite(x0)) { x0 = -60; y0 = -60; x1 = 120; y1 = 120; }
    return { x0: x0 - 40, y0: y0 - 40, x1: x1 + 40, y1: y1 + 40 };
  }
  fit(apply = true) {
    if (!apply || !this.model) return;
    const b = this.bounds(), cw = this.cw(), ch = this.ch();
    let w = b.x1 - b.x0, h = b.y1 - b.y0;
    const ar = cw / ch;
    if (w / h > ar) h = w / ar; else w = h * ar;
    this.vb = { x: (b.x0 + b.x1) / 2 - w / 2, y: (b.y0 + b.y1) / 2 - h / 2 - h * 0.03, w, h };
  }
  applyVB() { this.svg.setAttribute('viewBox', `${this.vb.x} ${this.vb.y} ${this.vb.w} ${this.vb.h}`); }

  redraw() {
    if (!this.model) return;
    const m = this.model, k = this.vb.w / this.cw(); // inches per pixel
    const fs = 12 * k, sw = (px) => px * k;
    const parts = [];
    // grid: 1 ft minor, 5 ft major
    const g0x = Math.floor(this.vb.x / 12) * 12, g0y = Math.floor(this.vb.y / 12) * 12;
    if (k < 2.5) {
      let d = '', D = '';
      for (let x = g0x; x < this.vb.x + this.vb.w; x += 12) (x % 60 === 0 ? (D += `M${x} ${this.vb.y}V${this.vb.y + this.vb.h}`) : (d += `M${x} ${this.vb.y}V${this.vb.y + this.vb.h}`));
      for (let y = g0y; y < this.vb.y + this.vb.h; y += 12) (y % 60 === 0 ? (D += `M${this.vb.x} ${y}H${this.vb.x + this.vb.w}`) : (d += `M${this.vb.x} ${y}H${this.vb.x + this.vb.w}`));
      parts.push(`<path d="${d}" stroke="var(--pl-grid)" stroke-width="${sw(1)}"/><path d="${D}" stroke="var(--pl-grid2)" stroke-width="${sw(1)}"/>`);
    }
    // context
    const ctx = [...m.context].sort((a, b) => (a.z1 ?? 0) - (b.z1 ?? 0));
    for (const c of ctx) {
      if (c.mat === 'wood' && c.support === false && c.z1 - c.z0 > 20) { // columns
        parts.push(`<rect x="${c.x0}" y="${c.y0}" width="${c.x1 - c.x0}" height="${c.y1 - c.y0}" fill="none" class="ctx" stroke-dasharray="${sw(3)} ${sw(3)}" stroke-width="${sw(1)}"/>`); continue;
      }
      if (c.mat === 'wood') continue;
      const fill = FILL[c.mat] || FILL.concrete;
      parts.push(`<rect x="${c.x0}" y="${c.y0}" width="${c.x1 - c.x0}" height="${c.y1 - c.y0}" fill="${fill}" class="ctx" stroke-width="${sw(c.mat === 'wall' ? 0 : 1)}"/>`);
      if (c.type === 'ramp') {
        const cx = (c.x0 + c.x1) / 2, ya = c.y0 + 10, yb = c.y1 - 10;
        parts.push(`<path d="M${cx} ${ya}V${yb}M${cx - 6} ${yb - 10}L${cx} ${yb}L${cx + 6} ${yb - 10}" class="ctx" stroke-width="${sw(1.2)}" fill="none"/><text x="${cx + 8}" y="${(ya + yb) / 2}" class="lbl" font-size="${fs}">DN ${(Math.abs(c.za - c.zb) / (c.y1 - c.y0) * 100).toFixed(1)}%</text>`);
      }
    }
    // wall hatch label
    const wall = m.context.find((c) => c.mat === 'wall');
    if (wall) parts.push(`<text x="${(wall.x0 + wall.x1) / 2}" y="${wall.y0 - 6 * k}" text-anchor="middle" class="lbl" font-size="${fs}">HOUSE</text>`);

    // rails
    for (const L of m.legs) {
      const on = this.sel && this.sel.path === L.path.id && this.sel.leg === L.idx;
      const cls = `rail${!L.guard ? ' hr' : ''}${on ? ' on' : ''}`;
      const d = `M${L.A[0]} ${L.A[1]}L${L.B[0]} ${L.B[1]}`;
      parts.push(`<path d="${d}" class="${cls}" stroke-width="${sw(on ? 4 : 3)}" data-path="${esc(L.path.id)}" data-leg="${L.idx}"/>`);
      parts.push(`<path d="${d}" class="hit" stroke-width="${sw(16)}" data-path="${esc(L.path.id)}" data-leg="${L.idx}"/>`);
      if (L.kind !== 'level') { // stair / ramp arrow along the leg (down direction)
        const down = (L.B[2] < L.A[2]); const [p, q] = down ? [L.A, L.B] : [L.B, L.A];
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
        const s = 7 * k, ax = Math.cos(ang), ay = Math.sin(ang);
        parts.push(`<path d="M${mx - ax * s - ay * s} ${my - ay * s + ax * s}L${mx + ax * s} ${my + ay * s}L${mx - ax * s + ay * s} ${my - ay * s - ax * s}" fill="none" stroke="var(--pl-ink2)" stroke-width="${sw(1.4)}"/>`);
      }
    }
    // posts
    const pw = this.postW || 2;
    for (const p of m.posts) {
      const a = Math.atan2(p.dir[1], p.dir[0]) * 180 / Math.PI;
      parts.push(`<rect x="${p.x - pw / 2}" y="${p.y - pw / 2}" width="${pw}" height="${pw}" class="post" transform="rotate(${a} ${p.x} ${p.y})"/>`);
    }
    // gates
    for (const g of m.gates) {
      const hx = g.hinge[0], hy = g.hinge[1], lx = g.latch[0], ly = g.latch[1];
      const sgn = g.swing === 'out' ? -1 : 1;
      const ox = g.nW[0] * sgn * g.width, oy = g.nW[1] * sgn * g.width;
      const ex = hx + ox, ey = hy + oy;
      const sweep = ((lx - hx) * oy - (ly - hy) * ox) > 0 ? 1 : 0;
      parts.push(`<path d="M${hx} ${hy}L${ex} ${ey}" class="gate" stroke-width="${sw(2)}"/><path d="M${ex} ${ey}A${g.width} ${g.width} 0 0 ${sweep} ${lx} ${ly}" class="gate" stroke-dasharray="${sw(4)} ${sw(3)}" stroke-width="${sw(1.2)}"/>`);
      parts.push(`<text x="${(hx + lx) / 2 + ox * 0.45}" y="${(hy + ly) / 2 + oy * 0.45}" text-anchor="middle" class="lbl" font-size="${fs * 0.95}" fill="#e0592a">GATE</text>`);
    }
    // dimensions
    const showDims = this.showDims !== false;
    if (showDims) for (const dm of m.dims) {
      const n = dm.nW, off = 16 + 14 * k;
      const a = [dm.a[0] - n[0] * off, dm.a[1] - n[1] * off], b = [dm.b[0] - n[0] * off, dm.b[1] - n[1] * off];
      const t = 5 * k;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let deg = ang * 180 / Math.PI; if (deg > 90 || deg < -90) deg += 180;
      const tx = (a[0] + b[0]) / 2 - n[0] * 7 * k, ty = (a[1] + b[1]) / 2 - n[1] * 7 * k;
      const tick = (p) => `M${p[0] - Math.cos(ang + Math.PI / 4) * t} ${p[1] - Math.sin(ang + Math.PI / 4) * t}L${p[0] + Math.cos(ang + Math.PI / 4) * t} ${p[1] + Math.sin(ang + Math.PI / 4) * t}`;
      parts.push(`<path d="M${dm.a[0] - n[0] * 4} ${dm.a[1] - n[1] * 4}L${a[0] - n[0] * 4 * k} ${a[1] - n[1] * 4 * k}M${dm.b[0] - n[0] * 4} ${dm.b[1] - n[1] * 4}L${b[0] - n[0] * 4 * k} ${b[1] - n[1] * 4 * k}M${a[0]} ${a[1]}L${b[0]} ${b[1]}${tick(a)}${tick(b)}" class="dim" stroke-width="${sw(1)}"/>`);
      const txt = dm.kind === 'stair' && dm.risers ? `${ftIn(dm.len)}  ·  ${dm.risers}R` : dm.kind === 'ramp' ? `${ftIn(dm.len)} ramp` : ftIn(dm.len);
      parts.push(`<text x="${tx}" y="${ty}" class="dimt" font-size="${fs}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${deg} ${tx} ${ty})" paint-order="stroke" style="stroke:light-dark(#fbfbfc,#131518)" stroke-width="${sw(4)}" data-dim="${esc(dm.path)}" data-leg="${dm.leg}">${esc(txt)}</text>`);
    }
    // scale bar (5 ft)
    const sx = this.vb.x + 16 * k, sy = this.vb.y + this.vb.h - 18 * k;
    parts.push(`<path d="M${sx} ${sy}h60M${sx} ${sy - 4 * k}v${8 * k}M${sx + 60} ${sy - 4 * k}v${8 * k}" stroke="var(--pl-ink2)" stroke-width="${sw(1.5)}"/><text x="${sx + 66}" y="${sy}" class="lbl" font-size="${fs}" dominant-baseline="middle">5 ft</text>`);
    this.svg.innerHTML = parts.join('');
    this.applyVB();
  }

  cw() { return this._size?.w ?? (this.el.clientWidth || 600); }
  ch() { return this._size?.h ?? (this.el.clientHeight || 400); }

  /** Static SVG string for the proposal sheet (light colours, no selection). */
  exportSVG(w = 700, h = 460) {
    const old = { ...this.vb }, oldSel = this.sel;
    this._size = { w, h }; this.sel = null;
    this.fit(true); this.redraw();
    const inner = this.svg.innerHTML, vb = { ...this.vb };
    this._size = null; this.vb = old; this.sel = oldSel; this.redraw();
    return `<svg xmlns="${NS}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" style="--pl-concrete:#e6e4e0;--pl-deck:#efe2d2;--pl-wall:#cfd3d8;--pl-ink:#15181c;--pl-ink2:#6b737d;--pl-blue:#2b6cb0;--pl-grid:#eceef0;--pl-grid2:#dde0e3;background:#fff"><style>.rail{fill:none;stroke:#15181c;stroke-linecap:round}.rail.hr{stroke-dasharray:6 4}.hit{display:none}.post{fill:#15181c}.dim{stroke:#2b6cb0;fill:none}.dimt{fill:#2b6cb0;font-family:'Barlow SC',sans-serif;font-weight:600}.lbl{fill:#6b737d;font-family:'Barlow SC',sans-serif;font-weight:600}.ctx{stroke:#6b737d}.gate{stroke:#e0592a;fill:none}</style>${inner.replace(/light-dark\(([^,]+),[^)]+\)/g, '$1')}</svg>`;
  }
}
