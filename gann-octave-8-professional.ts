// Gann Octave 8 Professional
// Inputs, calculation and drawing.
// Self-contained: no shared files, no chart engine. The drawing function takes the chart's own
// coordinate mapping: yy maps a price to a pixel, xOf maps a bar index to a pixel, bw is the bar width,
// ph is the pane height, and o is { inst: { params, colors, hidden }, res: { g: <the calculation> } }.

export type Bars = { d: number[]; o: number[]; h: number[]; l: number[]; c: number[]; v: number[] };
export type Arr = (number | null)[];

export type ParamSpec = { key: string; label: string; def: number | boolean | string; g?: string; opts?: string[]; kind?: 'date' | 'time'; step?: number };
const PG = (g: string, key: string, label: string, def: number | boolean | string, opts?: string[], step?: number): ParamSpec => ({ key, label, def, g, opts, ...(step ? { step } : {}) });
const PGD = (g: string, key: string, label: string, kind: 'date' | 'time'): ParamSpec => ({ key, label, def: '', g, kind });

export const params: ParamSpec[] = [PG('Basic Settings', 'lookback', 'Lookback Period', 50),
            PG('Basic Settings', 'showLevels', 'Show Octave Levels', true),
            PG('Basic Settings', 'showLabels', 'Show Level Labels', true),
            PG('Basic Settings', 'trigger', 'Recalculation Trigger', 'Time-based', ['Time-based', 'New High/Low']),
            PG('Basic Settings', 'timeInterval', 'Time Interval (bars)', 36),
            PG('Gann Angles', 'showAngles', 'Show Gann Angles', true),
            PG('Gann Angles', 'pivotPeriod', 'Pivot Period for Angles', 100),
            PG('Gann Angles', 'showMirror', 'Show Mirror Angles (Downward)', false),
            PG('Gann Angles', 'show4x1', '4x1 (75)', true), PG('Gann Angles', 'show2x1', '2x1 (63.75)', true),
            PG('Gann Angles', 'show1x1', '1x1 (45)', true), PG('Gann Angles', 'show1x2', '1x2 (26.25)', true),
            PG('Gann Angles', 'show1x4', '1x4 (15)', true), PG('Gann Angles', 'lineExtend', 'Angle Line Extend (bars)', 20),
            PG('Signals', 'showSignals', 'Show Buy / Sell Signals', true),
            PG('Style', 'width', 'Level Line Width', 1), PG('Style', 'labels', 'Labels', true),
            PG('Style', 'sStatusInputs', 'Inputs in status line', false)];

export function gannOct8(b: Bars, p: Record<string, any>) {
    const n = b.c.length, out: any = { ok: false };
    if (!n) return out;
    const lb = Math.max(10, Math.min(200, Number(p.lookback) || 50));
    const interval = Math.max(5, Number(p.timeInterval) || 36);
    const newHighLow = String(p.trigger || '').indexOf('New') === 0;
    const L: number[][] = [], hiA: number[] = [], loA: number[] = [];
    let sH: number | null = null, sL: number | null = null, lastCalc = -1;
    for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - lb + 1);
        let ch = -Infinity, cl = Infinity;
        for (let j = a; j <= i; j++) { if (b.h[j] > ch) ch = b.h[j]; if (b.l[j] < cl) cl = b.l[j]; }
        const recalc = newHighLow
            ? (sH === null || sL === null || ch > sH * 1.001 || cl < sL * 0.999)
            : (lastCalc < 0 || i - lastCalc >= interval);
        if (recalc) { sH = ch; sL = cl; lastCalc = i; }
        const H = sH as number, Lo = sL as number, rng = H - Lo;
        const row: number[] = [];
        for (let k = 0; k <= 8; k++) row.push(rng > 0 ? Lo + rng * k / 8 : NaN);
        L.push(row); hiA.push(H); loA.push(Lo);
    }
    /* Pivot period window, the oldest extreme of each side, and the source's 50 point gate on the range. */
    const pp = Math.max(5, Math.min(300, Number(p.pivotPeriod) || 100));
    const a0 = Math.max(0, n - pp);
    let rH = -Infinity, rL = Infinity;
    for (let i = a0; i < n; i++) { if (b.h[i] > rH) rH = b.h[i]; if (b.l[i] < rL) rL = b.l[i]; }
    let pLowBar = a0, pHighBar = a0;
    for (let i = a0; i < n; i++) { if (b.l[i] === rL) { pLowBar = i; break; } }
    for (let i = a0; i < n; i++) { if (b.h[i] === rH) { pHighBar = i; break; } }
    const gate = rH - rL >= 50;
    out.ok = true; out.L = L; out.hi = hiA; out.lo = loA; out.cl = b.c;
    out.piv = { gate, slope: gate ? (rH - rL) / pp : 0, lowBar: pLowBar, lowPrice: rL, highBar: pHighBar, highPrice: rH, range: rH - rL, pp };
    return out;
}

export function goct8Draw(ctx: CanvasRenderingContext2D, o: any, yy: (v: number) => number, pw: number, i0: number, i1: number, xOf: (i: number) => number, bw: number, ph: number) {
    const p = o.inst.params, g = o.res.g; if (!g || !g.ok) return;
    const n = g.cl.length, last = n - 1, w = Math.max(1, Number(p.width) || 1);
    const CR = '#F23645', CS = '#089981', CN = '#B2B5BE';
    const x1 = Math.max(0, xOf(i0)), x2 = Math.min(pw, xOf(i1) + 3 * bw);
    const lv = g.L[last] as number[], hi = g.hi[last], lo = g.lo[last];
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, pw, ph); ctx.clip();
    ctx.font = '10px -apple-system, Segoe UI, Roboto, sans-serif'; ctx.textBaseline = 'middle';
    if (p.showLevels !== false && isFinite(hi) && hi > lo) {
        for (let k = 0; k <= 8; k++) {
            const v = lv[k]; if (!isFinite(v)) continue;
            const crit = k === 4, col = crit ? CN : (k > 4 ? CR : CS);
            ctx.strokeStyle = col; ctx.lineWidth = crit ? Math.max(2, w + 2) : w; ctx.setLineDash(crit ? [] : [5, 4]);
            const Y = yy(v); ctx.beginPath(); ctx.moveTo(x1, Y); ctx.lineTo(x2, Y); ctx.stroke(); ctx.setLineDash([]);
            if (p.showLabels !== false) {
                const pct = (k * 12.5).toFixed(1).replace('.0', '') + '%' + (crit ? ' CRITICAL' : '');
                ctx.fillStyle = col; ctx.textAlign = 'left';
                ctx.fillText(pct + ' | ' + v.toFixed(2), Math.min(x2 + 4, pw - 96), Y - 3);
            }
        }
    }
    const pv = g.piv;
    if (p.showAngles !== false && pv.gate && pv.slope > 0) {
        const ext = Number(p.lineExtend) || 20, endBar = last + ext, bars = endBar - pv.lowBar;
        const rays: [string, number, string, number][] = [
            ['show4x1', 4, CR, w + 1], ['show2x1', 2, '#ff9800', w], ['show1x1', 1, '#2962ff', w],
            ['show1x2', 0.5, '#089981', w], ['show1x4', 0.25, '#089981', w + 1]];
        const seg = (x1b: number, y1b: number, x2b: number, y2b: number, c: string, ww: number, label?: string) => {
            ctx.strokeStyle = c; ctx.lineWidth = ww; ctx.setLineDash([]);
            ctx.beginPath(); ctx.moveTo(xOf(x1b), yy(y1b)); ctx.lineTo(xOf(x2b), yy(y2b)); ctx.stroke();
            if (label && p.labels !== false) { ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.fillText(label, xOf(x2b) + 2, yy(y2b)); }
        };
        for (const [key, mult, c, ww] of rays) {
            if (p[key] === false) continue;
            const lab = mult === 4 ? '4x1 (75)' : mult === 2 ? '2x1 (63.75)' : mult === 1 ? '1x1 (45)' : mult === 0.5 ? '1x2 (26.25)' : '1x4 (15)';
            seg(pv.lowBar, pv.lowPrice, endBar, pv.lowPrice + pv.slope * mult * bars, c, ww, lab);
        }
        if (p.showMirror) for (const [key, mult, c, ww] of rays) {
            if (p[key] === false) continue;
            seg(pv.highBar, pv.highPrice, endBar, pv.highPrice - pv.slope * mult * (endBar - pv.highBar), c, ww);
        }
    }
    if (p.showSignals !== false) {
        const a = Math.max(1, i0), z = Math.min(i1, last);
        for (let i = a; i <= z; i++) {
            const row = g.L[i], rowp = g.L[i - 1]; if (!row || !rowp) continue;
            const c0 = g.cl[i - 1], c1 = g.cl[i];
            const hit = (lv1: number, lv0: number) => c1 > lv1 && c0 <= lv0 ? 1 : c1 < lv1 && c0 >= lv0 ? -1 : 0;
            const s50 = hit(row[4], rowp[4]), s25 = hit(row[2], rowp[2]), s75 = hit(row[6], rowp[6]);
            const s1 = hit(row[1], rowp[1]), s7 = hit(row[7], rowp[7]);
            const mark = (dir: number, y: number, col: string, sz: number) => {
                const X = xOf(i), Y = yy(y) + (dir > 0 ? 12 : -12);
                ctx.fillStyle = col; ctx.beginPath();
                if (dir > 0) { ctx.moveTo(X, Y - sz); ctx.lineTo(X - sz, Y + sz); ctx.lineTo(X + sz, Y + sz); }
                else { ctx.moveTo(X, Y + sz); ctx.lineTo(X - sz, Y - sz); ctx.lineTo(X + sz, Y - sz); }
                ctx.closePath(); ctx.fill();
            };
            if (s50) mark(s50, s50 > 0 ? g.cl[i] : g.cl[i], s50 > 0 ? CS : CR, 6);
            if (s25) mark(s25, g.cl[i], s25 > 0 ? 'rgba(8,153,129,0.6)' : 'rgba(242,54,69,0.6)', 4);
            if (s75) mark(s75, g.cl[i], s75 > 0 ? 'rgba(8,153,129,0.6)' : 'rgba(242,54,69,0.6)', 4);
            if (s1) mark(s1, g.cl[i], s1 > 0 ? 'rgba(8,153,129,0.35)' : 'rgba(242,54,69,0.35)', 3);
            if (s7) mark(s7, g.cl[i], s7 > 0 ? 'rgba(8,153,129,0.35)' : 'rgba(242,54,69,0.35)', 3);
        }
    }
    ctx.restore();
}
