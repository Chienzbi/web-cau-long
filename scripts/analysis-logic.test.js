// Chạy: node scripts/analysis-logic.test.js — kiểm thử phần logic thuần của tab Phân tích (giữa PURE:START và PURE:END trong index.html)
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, process.argv[2] || '../index.html'), 'utf8');
const a = src.indexOf('/* PURE:START'), b = src.indexOf('/* PURE:END');
if (a < 0 || b < 0) throw new Error('không thấy khối PURE');
const api = new Function(src.slice(a, b) + ';return {STA,staApply,newRally,rallyStart,rallyEnd,rallyShot,rallyView,fmtRally,hudLayout,csvCell,buildCsv};')();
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

console.log(`\n${pass} đạt, ${fail} lỗi`);
process.exit(fail ? 1 : 0);
