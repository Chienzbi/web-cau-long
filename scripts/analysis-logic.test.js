// Chạy: node scripts/analysis-logic.test.js — kiểm thử phần logic thuần của tab Phân tích (giữa PURE:START và PURE:END trong index.html)
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, process.argv[2] || '../index.html'), 'utf8');
const a = src.indexOf('/* PURE:START'), b = src.indexOf('/* PURE:END');
if (a < 0 || b < 0) throw new Error('không thấy khối PURE');
const api = new Function(src.slice(a, b) + ';return {STA,staApply,newRally,rallyStart,rallyEnd,rallyShot,rallyView,fmtRally,hudLayout,csvCell,buildCsv,histBuild,histSim,bestNcc,assignMin,matchSlots,slotStatus};')();
const { staApply, newRally, rallyStart, rallyEnd, rallyShot, rallyView, fmtRally, hudLayout, csvCell, buildCsv } = api;
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; } catch (e) { fail++; console.log('✗', name, '\n   ', e.message.split('\n')[0]); } };
const near = (x, y, e = 1e-9) => assert.ok(Math.abs(x - y) <= e, `${x} ≠ ${y}`);

/* ===== STA ===== */
t('STA: trong pha, chạy 10 m trừ 2,5 điểm', () => near(staApply(100, 10, 0.5, 1, true), 97.5));
t('STA: chạy nhanh (>3 m/s) trừ thêm theo thời gian', () => near(staApply(100, 0, 1, 4, true), 98.5));
t('STA: chạy chậm (<=3 m/s) không bị trừ theo thời gian', () => near(staApply(100, 0, 1, 3, true), 100));
t('STA: giữa pha hồi 1 điểm/giây', () => near(staApply(50, 5, 1, 4, false), 51));
t('STA: không vượt 100 khi hồi', () => assert.strictEqual(staApply(99.9, 0, 1.5, 0, false), 100));
t('STA: không xuống dưới 0', () => assert.strictEqual(staApply(1, 400, 1, 8, true), 0));
t('STA biên: dt = 0 không đổi (trừ phần quãng đường)', () => near(staApply(80, 0, 0, 9, true), 80));
t('STA biên: dt âm (tua lùi) bị bỏ qua', () => near(staApply(50, 0, -3, 9, true), 50));
t('STA biên: dt lớn hơn 1,5 s (nhảy khung) bị bỏ qua', () => { near(staApply(50, 0, 30, 9, true), 50); near(staApply(50, 0, 30, 0, false), 50); });
t('STA xấu: NaN/undefined/chuỗi không làm hỏng giá trị', () => {
  assert.strictEqual(staApply(NaN, 1, 1, 1, true), 100 - 0.25);
  assert.strictEqual(staApply(undefined, NaN, NaN, NaN, true), 100);
  assert.strictEqual(staApply('80', 0, 1, 0, false), 100);          // chuỗi coi như thiếu => 100
  assert.ok(Number.isFinite(staApply(Infinity, Infinity, Infinity, Infinity, true)));
});
t('STA xấu: quãng đường âm không làm tăng thể lực trong pha', () => near(staApply(50, -10, 0.1, 0, true), 50));
t('STA: chạy liên tục lâu thì giảm đơn điệu', () => { let v = 100, prev = 101; for (let i = 0; i < 200; i++) { v = staApply(v, 0.4, 0.1, 4, true); assert.ok(v <= prev); prev = v; } assert.ok(v < 100 && v >= 0); });

/* ===== Pha cầu ===== */
t('Pha: bắt đầu rồi kết thúc ghi thời lượng và số cú', () => {
  const R = newRally(); assert.ok(rallyStart(R, 10)); rallyShot(R, 11, 1); rallyShot(R, 12, 1);
  const it = rallyEnd(R, 30.5); assert.deepStrictEqual([it.start, it.dur, it.shots], [10, 20.5, 2]); assert.strictEqual(R.list.length, 1);
});
t('Pha: bấm + khi chưa có pha tự bắt đầu pha', () => { const R = newRally(); rallyShot(R, 5, 1); assert.ok(R.active); assert.strictEqual(R.t0, 5); assert.strictEqual(R.shots, 1); });
t('Pha biên: bắt đầu hai lần liên tiếp không đặt lại pha đang chạy', () => { const R = newRally(); rallyStart(R, 3); rallyShot(R, 4, 1); assert.strictEqual(rallyStart(R, 9), false); assert.strictEqual(R.t0, 3); assert.strictEqual(R.shots, 1); });
t('Pha lỗi: kết thúc khi chưa bắt đầu trả null, không ghi gì', () => { const R = newRally(); assert.strictEqual(rallyEnd(R, 5), null); assert.strictEqual(R.list.length, 0); });
t('Pha lỗi: bấm − khi không có pha không làm gì, và không xuống âm', () => { const R = newRally(); rallyShot(R, 1, -1); assert.strictEqual(R.shots, 0); rallyStart(R, 1); rallyShot(R, 1, -1); rallyShot(R, 1, -1); assert.strictEqual(R.shots, 0); });
t('Pha biên: tua lùi trước thời điểm bắt đầu — thời gian hiển thị là 0, kết thúc có thời lượng 0', () => {
  const R = newRally(); rallyStart(R, 50); assert.strictEqual(rallyView(R, 20).time, 0);
  const it = rallyEnd(R, 20); assert.strictEqual(it.dur, 0); assert.strictEqual(it.end, 50);
});
t('Pha xấu: thời điểm NaN/âm/undefined được coi là 0', () => { const R = newRally(); rallyStart(R, NaN); assert.strictEqual(R.t0, 0); rallyEnd(R, -5); assert.strictEqual(R.list[0].dur, 0); const R2 = newRally(); rallyStart(R2, undefined); assert.strictEqual(R2.t0, 0); });
t('Pha: khi không chạy hiển thị pha gần nhất; chưa có pha thì 0', () => {
  const R = newRally(); assert.deepStrictEqual(rallyView(R, 5), { active: false, time: 0, shots: 0 });
  rallyStart(R, 1); rallyShot(R, 2, 1); rallyEnd(R, 11); assert.deepStrictEqual(rallyView(R, 99), { active: false, time: 10, shots: 1 });
});
t('Pha: nhiều pha liên tiếp tách riêng số cú', () => {
  const R = newRally(); for (let i = 0; i < 3; i++) { rallyStart(R, i * 10); for (let k = 0; k <= i; k++) rallyShot(R, i * 10 + k, 1); rallyEnd(R, i * 10 + 5); }
  assert.deepStrictEqual(R.list.map(x => x.shots), [1, 2, 3]);                  // lần "+" đầu khi đã bắt đầu pha thì đếm 1 cú, không bắt đầu lại
});
t('Pha (đua): bấm + rất nhanh 1000 lần giữ đúng số đếm', () => { const R = newRally(); for (let i = 0; i < 1000; i++) rallyShot(R, 1, 1); assert.strictEqual(R.shots, 1000); assert.strictEqual(R.list.length, 0); });
t('fmtRally: định dạng mm:ss.cc, làm tròn xuống', () => { assert.strictEqual(fmtRally(21.169), '00:21.16'); assert.strictEqual(fmtRally(0), '00:00.00'); assert.strictEqual(fmtRally(61.5), '01:01.50'); });
t('fmtRally biên/xấu: âm, NaN, undefined, vô cực, giá trị rất lớn', () => {
  assert.strictEqual(fmtRally(-3), '00:00.00'); assert.strictEqual(fmtRally(NaN), '00:00.00'); assert.strictEqual(fmtRally(undefined), '00:00.00');
  assert.strictEqual(fmtRally(Infinity), '00:00.00'); assert.strictEqual(fmtRally(-Infinity), '00:00.00'); assert.strictEqual(fmtRally(1e12), '99:59.99'); assert.strictEqual(fmtRally(59.999), '00:59.99');
});

/* ===== Bố cục ===== */
const overlap = (p, q) => p.x < q.x + q.w - 0.01 && q.x < p.x + p.w - 0.01 && p.y < q.y + q.h - 0.01 && q.y < p.y + p.h - 0.01;
const sizes = [[1560, 856], [1920, 1080], [3840, 2160], [1280, 720], [990, 764], [960, 540], [720, 1280], [1080, 1920], [640, 360], [480, 270], [320, 568], [200, 200]];
for (const [W, H] of sizes) {
  t(`Bố cục ${W}×${H}: các khối không chồng nhau và nằm trong khung ngang`, () => {
    const L = hudLayout(W, H, Math.max(0.55, W / 1560)), r = [L.top, L.players, L.map];
    for (let i = 0; i < r.length; i++) {
      assert.ok(r[i].x >= -0.01 && r[i].x + r[i].w <= W + 0.01, `khối ${i} vượt khung ngang`);
      assert.ok(r[i].y >= -0.01, 'vượt khung trên');
      for (let j = i + 1; j < r.length; j++) assert.ok(!overlap(r[i], r[j]), `khối ${i} chồng khối ${j}`);
    }
  });
}
t('Bố cục: video ngang rộng đặt bảng VĐV và bản đồ cùng hàng với 3 ô', () => { const L = hudLayout(1560, 856, 1); assert.strictEqual(L.players.y, L.top.y); assert.strictEqual(L.map.y, L.top.y); });
t('Bố cục: video dọc xếp bảng VĐV dưới hàng 3 ô', () => { const L = hudLayout(720, 1280, 0.55); assert.ok(L.players.y >= L.top.y + L.top.h); });
t('Bố cục xấu: tham số NaN/0/âm không sinh toạ độ NaN', () => {
  for (const args of [[1560, 856, NaN], [1560, 856, 0], [1560, 856, -2], [1560, 856, undefined]]) {
    const L = hudLayout(...args); for (const k of ['top', 'players', 'map']) for (const v of Object.values(L[k])) assert.ok(Number.isFinite(v), k + ' có giá trị không hữu hạn');
  }
});
t('Bố cục: chiều cao quá thấp vẫn trả về số hợp lệ', () => { const L = hudLayout(1560, 10, 1); assert.ok(Number.isFinite(L.map.y)); });

/* ===== CSV ===== */
t('CSV: nhân đôi dấu ngoặc kép và giữ dấu phẩy/xuống dòng trong ô', () => { assert.strictEqual(csvCell('A "B", C\nD'), '"A ""B"", C\nD"'); });
t('CSV: chặn công thức Excel (= + - @)', () => { for (const f of ['=1+1', '+SUM(A1)', '-2', '@x', '\tcmd']) assert.ok(csvCell(f).startsWith('"\''), f); });
t('CSV: số, rỗng, null, undefined', () => { assert.strictEqual(csvCell(12.5), '"12.5"'); assert.strictEqual(csvCell(''), '""'); assert.strictEqual(csvCell(null), '""'); assert.strictEqual(csvCell(undefined), '""'); });
t('CSV: tên tiếng Việt có dấu và có BOM đầu file', () => { const s = buildCsv([['VĐV', 'Quãng đường (m)'], ['Thắng', 12.3]]); assert.ok(s.startsWith('﻿"VĐV"')); assert.ok(s.includes('\r\n"Thắng","12.3"')); });
t('CSV: không có dòng nào thì chuỗi chỉ có BOM', () => assert.strictEqual(buildCsv([]), '﻿'));


/* ===== Nhận dạng lại VĐV (màu áo, NCC, ghép đồng thời, trạng thái) ===== */
const { histBuild, histSim, bestNcc, assignMin, matchSlots, slotStatus } = api;
const rgba = (r, g, b, a = 255, n = 16) => { const d = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { d[4 * i] = r; d[4 * i + 1] = g; d[4 * i + 2] = b; d[4 * i + 3] = a; } return d; };
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

t('hist: đầu vào xấu (null/undefined/rỗng/ngắn/không phải mảng) → null', () => { for (const x of [null, undefined, [], new Uint8ClampedArray(3), 5, 'abc', {}]) assert.strictEqual(histBuild(x), null); });
t('hist: toàn pixel trong suốt → null', () => assert.strictEqual(histBuild(rgba(10, 20, 30, 0)), null));
t('hist: một màu đặc → một ô bằng 1, tổng = 1', () => { const h = histBuild(rgba(255, 0, 0)); assert.strictEqual(h.length, 64); near(h.reduce((a, b) => a + b, 0), 1); assert.strictEqual(Math.max(...h), 1); });
t('hist: bỏ qua pixel trong suốt khi lẫn với pixel đặc', () => { const d = new Uint8ClampedArray(16); d.set([255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 0, 10, 10, 10, 0]); const h = histBuild(d); near(h.reduce((a, b) => a + b, 0), 1); assert.ok(Math.max(...h) <= 0.5 + 1e-9); });
t('sim: cùng biểu đồ = 1; khác hoàn toàn = 0', () => { const a = histBuild(rgba(255, 255, 255)), b = histBuild(rgba(0, 0, 255)); near(histSim(a, a), 1); near(histSim(a, b), 0); });
t('sim: áo trắng vs áo xanh dương rõ ràng thấp; trắng vs trắng hơi khác sáng vẫn cao', () => { assert.ok(histSim(histBuild(rgba(240, 240, 240)), histBuild(rgba(40, 60, 200))) < 0.2); assert.ok(histSim(histBuild(rgba(240, 240, 240)), histBuild(rgba(250, 235, 245))) > 0.9); });
t('sim xấu: thiếu dữ liệu / sai độ dài / NaN → 0,5 (trung tính)', () => { const a = histBuild(rgba(1, 2, 3)); assert.strictEqual(histSim(null, a), 0.5); assert.strictEqual(histSim(a, undefined), 0.5); assert.strictEqual(histSim(new Float32Array(10), a), 0.5); const nn = new Float32Array(64).fill(NaN); assert.strictEqual(histSim(nn, a), 0.5); });

const mkTpl = (w, h) => { const a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = 60 + 90 * Math.sin(x * 0.7) * Math.cos(y * 0.5) + (x > w / 2 ? 40 : 0) + y * 2; return a; };
const embed = (ww, wh, tpl, tw, th, ox, oy, gain = 1, bias = 0) => { const win = new Float32Array(ww * wh); for (let i = 0; i < win.length; i++) win[i] = 100 + 8 * (rnd() - 0.5); for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) win[(oy + y) * ww + ox + x] = tpl[y * tw + x] * gain + bias; return win; };
t('NCC: tìm đúng vị trí mẫu nhúng trong cửa sổ', () => { const tpl = mkTpl(12, 18), win = embed(60, 70, tpl, 12, 18, 23, 31); const r = bestNcc(win, 60, 70, tpl, 12, 18); assert.deepStrictEqual([r.dx, r.dy], [23, 31]); assert.ok(r.s > 0.95, r.s); });
t('NCC: bất biến với đổi sáng/tương phản (nhân 0,5 cộng 30)', () => { const tpl = mkTpl(12, 18), win = embed(60, 70, tpl, 12, 18, 10, 40, 0.5, 30); const r = bestNcc(win, 60, 70, tpl, 12, 18); assert.deepStrictEqual([r.dx, r.dy], [10, 40]); assert.ok(r.s > 0.95); });
t('NCC: nền sàn ngẫu nhiên không có người → điểm thấp (không đủ để nhận bừa)', () => { const tpl = mkTpl(12, 18), win = new Float32Array(60 * 70); for (let i = 0; i < win.length; i++) win[i] = 100 + 20 * (rnd() - 0.5); const r = bestNcc(win, 60, 70, tpl, 12, 18); assert.ok(r.s < 0.6, 'điểm ' + r.s); });
t('NCC: cửa sổ phẳng (không biến thiên) → điểm 0, không NaN', () => { const r = bestNcc(new Float32Array(60 * 70).fill(120), 60, 70, mkTpl(12, 18), 12, 18); assert.ok(Number.isFinite(r.s) && r.s <= 0.0001, r.s); });
t('NCC xấu: mẫu phẳng / mẫu lớn hơn cửa sổ / thiếu dữ liệu / độ dài sai → null', () => {
  assert.strictEqual(bestNcc(new Float32Array(100), 10, 10, new Float32Array(16).fill(5), 4, 4), null);
  assert.strictEqual(bestNcc(new Float32Array(100), 10, 10, mkTpl(12, 12), 12, 12), null);
  assert.strictEqual(bestNcc(null, 10, 10, mkTpl(4, 4), 4, 4), null); assert.strictEqual(bestNcc(new Float32Array(100), 10, 10, null, 4, 4), null);
  assert.strictEqual(bestNcc(new Float32Array(50), 10, 10, mkTpl(4, 4), 4, 4), null); assert.strictEqual(bestNcc(new Float32Array(100), 10, 10, mkTpl(4, 4), 0, 4), null);
});
t('NCC xấu: cửa sổ chứa NaN không làm hỏng (trả điểm thấp, không ném lỗi)', () => { const win = new Float32Array(60 * 70).fill(NaN); const r = bestNcc(win, 60, 70, mkTpl(12, 18), 12, 18); assert.ok(r === null || r.s < 0.6); });
t('NCC biên: mẫu đúng bằng cửa sổ', () => { const tpl = mkTpl(8, 8), r = bestNcc(tpl.slice(), 8, 8, tpl, 8, 8); assert.deepStrictEqual([r.dx, r.dy], [0, 0]); assert.ok(r.s > 0.999); });

t('ghép: rỗng → mảng rỗng; không cột → toàn −1', () => { assert.deepStrictEqual(assignMin([]), []); assert.deepStrictEqual(assignMin([[], []]), [-1, -1]); });
t('ghép: tối ưu toàn cục, không tham lam ([[1,2],[1,100]] → hàng 0 lấy cột 1)', () => assert.deepStrictEqual(assignMin([[1, 2], [1, 100]]), [1, 0]));
t('ghép: ưu tiên nhiều cặp hơn chi phí thấp', () => assert.deepStrictEqual(assignMin([[1, Infinity], [5, 6]]), [0, 1]));
t('ghép: toàn Infinity/NaN/chuỗi/âm vô cực → toàn −1', () => assert.deepStrictEqual(assignMin([[Infinity, NaN], ['1', undefined]]), [-1, -1]));
t('ghép: nhiều hàng hơn cột — mỗi cột dùng đúng một lần', () => { const r = assignMin([[1, 9], [2, 8], [3, 7], [4, 6]]); assert.strictEqual(r.filter(x => x >= 0).length, 2); assert.strictEqual(new Set(r.filter(x => x >= 0)).size, 2); });
t('ghép (ngẫu nhiên 300 ma trận): không cột nào bị dùng hai lần và số cặp ≥ ghép tham lam', () => {
  for (let k = 0; k < 300; k++) {
    const n = 1 + Math.floor(rnd() * 4), m = Math.floor(rnd() * 7), c = Array.from({ length: n }, () => Array.from({ length: m }, () => rnd() < 0.3 ? Infinity : Math.round(rnd() * 100) / 10));
    const r = assignMin(c), cols = r.filter(x => x >= 0); assert.strictEqual(new Set(cols).size, cols.length);
    r.forEach((j, i) => { if (j >= 0) assert.ok(Number.isFinite(c[i][j])); });
    const used = new Set(); let g = 0; c.forEach((row, i) => { let bj = -1; row.forEach((v, j) => { if (Number.isFinite(v) && !used.has(j) && (bj < 0 || v < row[bj])) bj = j; }); if (bj >= 0) { used.add(bj); g++; } });
    assert.ok(cols.length >= g, `tối ưu ${cols.length} < tham lam ${g}`);
  }
});
t('ghép: hiệu năng 4 hàng × 12 cột dưới 100 ms', () => { const c = Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => rnd() * 10)); const t0 = Date.now(); assignMin(c); assert.ok(Date.now() - t0 < 100); });

const H = (r, g, b) => histBuild(rgba(r, g, b));
const red = H(220, 30, 30), blue = H(30, 40, 220), white = H(240, 240, 240);
t('matchSlots: hai người đi chéo nhau — màu áo giữ đúng tên dù khoảng cách gần nhất sẽ hoán đổi', () => {
  const slots = [{ pos: [1, 5], hist: red, lastT: 10 }, { pos: [2, 5], hist: blue, lastT: 10 }];
  const cands = [{ court: [1.4, 5], hist: blue }, { court: [1.6, 5], hist: red }];            // ứng viên 0 (xanh) ở gần VĐV đỏ hơn về khoảng cách
  assert.deepStrictEqual(matchSlots(slots, cands, 10.1), [1, 0]);
});
t('matchSlots: cùng màu áo (cả hai trắng) thì dựa vào khoảng cách', () => {
  const slots = [{ pos: [1, 5], hist: white, lastT: 5 }, { pos: [4, 5], hist: white, lastT: 5 }];
  assert.deepStrictEqual(matchSlots(slots, [{ court: [4.2, 5], hist: white }, { court: [1.1, 5], hist: white }], 5.05), [1, 0]);
});
t('matchSlots: ứng viên ngoài cổng khoảng cách → −1 (không nhận người ở xa)', () => assert.deepStrictEqual(matchSlots([{ pos: [1, 5], hist: red, lastT: 5 }], [{ court: [5, 12], hist: red }], 5.05), [-1]));
t('matchSlots: VĐV mất dấu lâu được nới cổng nhưng vẫn tối đa 3,5 m', () => {
  const s = [{ pos: [1, 5], hist: red, lastT: 0 }];
  assert.deepStrictEqual(matchSlots(s, [{ court: [3.4, 5], hist: red }], 9), [0]);
  assert.deepStrictEqual(matchSlots(s, [{ court: [5.0, 5], hist: red }], 9), [-1]);
});
t('matchSlots: người duy nhất nhưng màu áo khác hẳn → không nhận (không gán nhầm)', () => assert.deepStrictEqual(matchSlots([{ pos: [1, 5], hist: red, lastT: 5 }], [{ court: [1.1, 5], hist: blue }], 5.05), [-1]));
t('matchSlots: thiếu biểu đồ màu thì chỉ xét khoảng cách', () => assert.deepStrictEqual(matchSlots([{ pos: [1, 5], lastT: 5 }], [{ court: [1.3, 5], hist: blue }], 5.05), [0]));
t('matchSlots: hai VĐV tranh một người — chỉ một VĐV được, người kia −1', () => { const r = matchSlots([{ pos: [1, 5], lastT: 5 }, { pos: [1.2, 5], lastT: 5 }], [{ court: [1.1, 5] }], 5.05); assert.strictEqual(r.filter(x => x === 0).length, 1); assert.strictEqual(r.filter(x => x === -1).length, 1); });
t('matchSlots xấu: rỗng, vị trí NaN, toạ độ ứng viên NaN, t NaN, lastT thiếu', () => {
  assert.deepStrictEqual(matchSlots([], [{ court: [1, 1] }], 1), []);
  assert.deepStrictEqual(matchSlots([{ pos: [1, 1] }], [], 1), [-1]);
  assert.deepStrictEqual(matchSlots([{ pos: [NaN, 1], lastT: 1 }], [{ court: [1, 1] }], 1), [-1]);
  assert.deepStrictEqual(matchSlots([{ pos: [1, 1], lastT: 1 }], [{ court: [NaN, 1] }], 1), [-1]);
  assert.deepStrictEqual(matchSlots([{ pos: [1, 1], lastT: 1 }], [{ court: [1.2, 1] }], NaN), [0]);
  assert.deepStrictEqual(matchSlots([null, { pos: [1, 1], lastT: 1 }], [null, { court: [1.1, 1] }], 1.1), [-1, 1]);
});
t('trạng thái: chưa gán / dữ liệu xấu → none', () => { for (const x of [-Infinity, NaN, undefined, null, '5', Infinity]) assert.strictEqual(slotStatus(10, x), 'none'); });
t('trạng thái: ngưỡng 1,0 s và 2,5 s', () => { assert.strictEqual(slotStatus(10, 10), 'ok'); assert.strictEqual(slotStatus(11, 10), 'ok'); assert.strictEqual(slotStatus(11.0001, 10), 'weak'); assert.strictEqual(slotStatus(12.5, 10), 'weak'); assert.strictEqual(slotStatus(12.5001, 10), 'lost'); });
t('trạng thái: tua lùi — lệch nhỏ vẫn ok, lệch lớn → lost; t NaN coi như 0', () => { assert.strictEqual(slotStatus(9.8, 10), 'ok'); assert.strictEqual(slotStatus(5, 10), 'lost'); assert.strictEqual(slotStatus(NaN, 0.5), 'ok'); });

const mixH = (r, w) => { const d = new Uint8ClampedArray((r + w) * 4); for (let i = 0; i < r + w; i++) { const c = i < r ? [220, 30, 30] : [240, 240, 240]; d.set([...c, 255], 4 * i); } return histBuild(d); };
t('matchSlots: màu áo làm nghiêng cán cân khi hai ứng viên đều vượt ngưỡng loại (không chỉ loại hẳn)', () => {
  const me = mixH(6, 4), nearWhite = mixH(0, 10), farSame = mixH(6, 4);                       // nearWhite giống ~40% (vượt ngưỡng 25%), farSame giống 100%
  assert.ok(histSim(me, nearWhite) > 0.25 && histSim(me, nearWhite) < 0.6);
  const r = matchSlots([{ pos: [1, 5], hist: me, lastT: 5 }], [{ court: [1.2, 5], hist: nearWhite }, { court: [1.5, 5], hist: farSame }], 5.05);
  assert.deepStrictEqual(r, [1]);
});
t('matchSlots: nếu màu áo giống nhau như nhau thì ứng viên gần hơn thắng', () => {
  const me = mixH(6, 4); assert.deepStrictEqual(matchSlots([{ pos: [1, 5], hist: me, lastT: 5 }], [{ court: [1.5, 5], hist: me }, { court: [1.2, 5], hist: me }], 5.05), [1]);
});

console.log(`\n${pass} đạt, ${fail} lỗi`);
process.exit(fail ? 1 : 0);

