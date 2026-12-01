#!/usr/bin/env node
/**
 * stop-guard.mjs — Hook "Stop" của Claude Code cho dự án HT-HydroTwin.
 *
 * Việc 1 — Cứu lỗi DSML: khi mô hình (qua cổng trung gian) in lệnh ra dạng chữ
 *   `<｜DSML｜ invoke name="Bash">…` thay vì gọi công cụ thật, Claude Code tưởng đã xong và dừng.
 *   Hook phát hiện mẫu đó và chặn việc dừng, yêu cầu gọi lại đúng công cụ.
 * Việc 2 — Tự chạy tiếp (autopilot): nếu có file .claude/autopilot.on và docs/KE_HOACH_CON_LAI.md
 *   còn bước "- [ ]", hook yêu cầu làm bước tiếp theo thay vì dừng.
 *   Mô hình được phép dừng khi câu trả lời có [CẦN HỎI], [DỪNG] hoặc [HOÀN TẤT].
 *
 * An toàn:
 *  - Claude Code tự ngắt sau 8 lần hook bắt làm tiếp liên tiếp mà không có lệnh nào chạy.
 *  - Hook tự thôi bắt làm tiếp nếu kế hoạch không thay đổi sau 6 lần liên tiếp (tránh chạy vòng vô ích).
 *  - Bất kỳ lỗi nào trong hook → cho phép dừng bình thường (không bao giờ làm hỏng phiên).
 * Tắt tự chạy: xóa file .claude/autopilot.on (phần cứu DSML vẫn hoạt động).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const PLAN_REL = 'docs/KE_HOACH_CON_LAI.md';
const NO_PROGRESS_LIMIT = 6;

function allowStop() { process.exit(0); }
function block(reason) {
  process.stdout.write(JSON.stringify({ decision: 'block', reason }));
  process.exit(0);
}

let raw = '';
try { raw = fs.readFileSync(0, 'utf8'); } catch { allowStop(); }
let input = {};
try { input = JSON.parse(raw || '{}'); } catch { allowStop(); }

try {
  const msg = String(input.last_assistant_message || '');
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

  /* ---------- Việc 1: lệnh bị in ra dạng chữ (DSML hoặc định dạng gọi hàm dạng văn bản) ---------- */
  const looksLikeTextToolCall =
    /[｜|]\s*DSML\s*[｜|]/.test(msg) ||
    /<\s*\/?\s*(function_calls|tool_calls)\s*>/.test(msg) ||
    /<\s*invoke\s+name\s*=\s*"[A-Za-z_]+"\s*>/.test(msg);
  if (looksLikeTextToolCall) {
    block(
      'Lệnh vừa rồi bị in ra dạng chữ (DSML) nên KHÔNG chạy. Gọi lại đúng lệnh đó bằng công cụ thật, ' +
      'không viết câu dẫn trước, mỗi lượt chỉ một công cụ, lệnh shell một dòng ngắn. Sau đó làm tiếp việc đang dở.'
    );
  }

  /* ---------- Việc 2: tự chạy tiếp theo kế hoạch ---------- */
  const flag = path.join(root, '.claude', 'autopilot.on');
  if (!fs.existsSync(flag)) allowStop();
  if (/\[(CẦN HỎI|CAN HOI|DỪNG|DUNG|HOÀN TẤT|HOAN TAT)\]/i.test(msg)) allowStop();

  const planPath = path.join(root, PLAN_REL);
  if (!fs.existsSync(planPath)) allowStop();
  const plan = fs.readFileSync(planPath, 'utf8');
  const open = plan.split(/\r?\n/).filter((l) => /^\s*-\s\[\s\]\s/.test(l));
  if (open.length === 0) allowStop();

  /* chống chạy vòng: kế hoạch không đổi sau nhiều lần bắt làm tiếp → cho dừng */
  const hash = crypto.createHash('sha1').update(plan).digest('hex');
  const sid = String(input.session_id || 'nosession').replace(/[^A-Za-z0-9_-]/g, '');
  const stateFile = path.join(os.tmpdir(), `ht-hydrotwin-autopilot-${sid}.json`);
  let st = { hash: '', same: 0 };
  try { st = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { /* lần đầu */ }
  st.same = st.hash === hash ? st.same + 1 : 0;
  st.hash = hash;
  try { fs.writeFileSync(stateFile, JSON.stringify(st)); } catch { /* bỏ qua */ }
  if (st.same >= NO_PROGRESS_LIMIT) allowStop();

  const next = open[0].replace(/^\s*-\s\[\s\]\s*/, '').slice(0, 160);
  block(
    `Kế hoạch còn ${open.length} bước chưa xong. Nếu bước vừa làm đã đạt "Xong khi": đánh dấu [x] trong ${PLAN_REL}, ` +
    `thêm 1 dòng vào docs/TIEN_DO.md, commit. Rồi làm ngay bước tiếp theo: "${next}". ` +
    'Chỉ dừng khi cần hỏi chủ dự án ([CẦN HỎI]), lỗi lặp quá 2 lần ([DỪNG]) hoặc hết kế hoạch ([HOÀN TẤT]).'
  );
} catch {
  allowStop();
}
