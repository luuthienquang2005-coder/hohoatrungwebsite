# Chạy tự động giai đoạn 6 → 11 bằng một prompt

Bộ này thay cho việc dán từng prompt giai đoạn 6–11 trong `PROMPTS.md`. Bạn dán **một** prompt; Claude Code tự làm lần lượt 31 bước nhỏ trong `docs/KE_HOACH_CON_LAI.md`, mỗi bước xong là commit. Hook `stop-guard` tự xử lý lỗi DSML và tự bắt làm bước tiếp theo, nên không còn cảnh phiên đứng im chờ bạn.

## 1. Cài đặt (một lần, khoảng 5 phút)

1. Chép vào `D:\website`, giữ đúng đường dẫn:
   - `.claude/hooks/stop-guard.mjs`
   - `.claude/settings.json` — nếu bạn đã có file này, thay bằng file mới (đã gồm luôn các quy tắc `deny`/`ask` bảo vệ file gốc).
   - `docs/KE_HOACH_CON_LAI.md`
   - `PROMPT_CHAY_TU_DONG.md` (file này)
2. Bật tự chạy: tạo một file rỗng tên `autopilot.on` trong thư mục `D:\website\.claude\`. Trong PowerShell:

   ```text
   New-Item -ItemType File D:\website\.claude\autopilot.on
   ```

3. Commit trước khi chạy, để có điểm quay lại:

   ```text
   git add -A
   git commit -m "chore: thêm kế hoạch chạy tự động và hook stop-guard"
   ```

4. Thoát hẳn VS Code (File → Exit) rồi mở lại để Claude Code nạp hook. Trong Claude Code gõ `/hooks`: phải thấy một hook ở mục **Stop**.

## 2. Prompt duy nhất (dán sau `/clear`)

```text
CHẠY TỰ ĐỘNG — HT-HydroTwin, giai đoạn 6 → 11.
Đọc CLAUDE.md (mục 1, 5, 6 và mục 15 nếu có), docs/QUYET_DINH.md, docs/TIEN_DO.md, rồi docs/KE_HOACH_CON_LAI.md — đọc kỹ phần "Quy tắc chạy" và tuân thủ tuyệt đối.
Làm lần lượt các dòng "- [ ]" từ trên xuống, bắt đầu từ dòng chưa xong đầu tiên. Không trình kế hoạch, không hỏi xác nhận. Mỗi bước: làm → chạy kiểm tra ở "Xong khi" → đánh dấu [x] + 1 dòng kết quả → 1 dòng vào TIEN_DO → commit → sang bước sau ngay.
Gọi công cụ: mỗi lượt đúng một công cụ, gọi ngay không viết câu dẫn, lệnh shell một dòng ngắn, thao tác file bằng Read/Edit/Write.
Chỉ dừng với [CẦN HỎI] (điểm chạm số liệu), [DỪNG] (lỗi lặp quá 2 lần) hoặc [HOÀN TẤT].
```

Khi bị dừng giữa chừng vì bất kỳ lý do gì, cứ `/clear` rồi dán lại **đúng prompt này**: nó luôn tiếp tục từ bước chưa xong đầu tiên.

## 3. Trong lúc chạy

- Xem tiến độ: mở `docs/KE_HOACH_CON_LAI.md` (dòng `- [x]` là xong) hoặc `git log --oneline`.
- Xem web: mở terminal riêng, `npm run dev`. Nếu báo đã có tiến trình Vite khác, xem cách xử lý ở hướng dẫn trước.
- Nên `/clear` + dán lại prompt khi đã thấy tự nén ngữ cảnh 2 lần liên tiếp, hoặc mỗi khi xong một giai đoạn (6, 7, 8…): ngữ cảnh mới thì nhanh và ít nhầm hơn.
- Muốn tạm dừng: bấm **Esc**. Muốn tắt hẳn tự chạy: xóa file `.claude\autopilot.on` (phần cứu lỗi DSML vẫn hoạt động).
- Nếu Claude Code hỏi duyệt lệnh `rm`, `git reset`, `git clean` hoặc `Remove-Item`: đó là quy tắc `ask` cố ý đặt để bảo vệ dự án. Đọc kỹ lệnh rồi mới chọn.

## 4. Khi Claude Code dừng

| Nó viết | Nghĩa là | Bạn làm |
|---|---|---|
| `[CẦN HỎI]` + câu hỏi | cần bạn quyết một điểm số liệu/câu chữ | trả lời thẳng trong chat; nó tự ghi vào QUYET_DINH và làm tiếp |
| `[DỪNG]` + mô tả lỗi | lỗi lặp lại, không tự sửa được | gửi mô tả đó cho tôi hoặc dùng mẫu prompt sửa lỗi (PROMPTS.md mục E) |
| `[HOÀN TẤT]` | xong hết kế hoạch | chạy `npm run verify`, tự xem web, làm danh sách kiểm tra ở PROMPTS.md mục G |
| dừng mà không có nhãn nào | hook đã hết lượt cứu liên tiếp (giới hạn 8 lần của Claude Code) hoặc kế hoạch không tiến triển sau 6 lần | `/clear` rồi dán lại prompt ở mục 2 |

## 5. Giới hạn cần biết

- Hook **không ngăn được** lỗi DSML phát sinh; nó chỉ tự gọi lại khi lỗi xảy ra. Gốc của lỗi vẫn là cổng xpiki chuyển yêu cầu sang mô hình DeepSeek. Nếu một mô hình trong `/model` ít lỗi hơn, hãy dùng mô hình đó.
- Tự chạy không làm mỗi bước nhanh hơn; nó loại bỏ thời gian chờ bạn quay lại gõ tiếp. Toàn bộ 31 bước vẫn mất nhiều giờ, nhưng có thể chạy cả đêm.
- Chạy không người trông với `Bash(*)` là chấp nhận rủi ro. Lớp bảo vệ là: quy tắc `deny`/`ask`, commit sau mỗi bước, và bản sao file gốc bạn nên để ngoài dự án (ví dụ `D:\backup\`).
