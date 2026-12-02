# HƯỚNG DẪN QUẢN TRỊ NỘI DUNG — HT-HydroTwin

> Dành cho chủ dự án và người được giao cập nhật nội dung hồ Hòa Trung.
> Mọi thao tác dưới đây thực hiện trên trình duyệt; không cần biết lập trình.
> Đọc hết phần **Nguyên tắc** trước khi sửa bất kỳ con số nào.

---

## 1. Nguyên tắc bất di bất dịch

1. **Không bịa số liệu.** Con số phải truy được về dữ liệu gốc, được tính bằng thuật toán của
   bản gốc, hoặc do chính bạn nhập ở đây. Không thêm số "minh họa", không làm tròn lại.
2. **Bản nháp và bản xuất bản là hai thứ khác nhau.** Sửa và lưu nháp **không** làm đổi trang
   công khai. Chỉ khi bấm **Xuất bản**, người xem mới thấy nội dung mới.
3. **Mỗi lần xuất bản tạo một phiên bản** trong Lịch sử — luôn khôi phục lại được.
4. Nếu phát hiện hai nguồn số liệu mâu thuẫn, **không tự chọn một số**; ghi vào Sổ mâu thuẫn
   (mục 6) và ghi rõ nguồn từng bên.

---

## 2. Đăng nhập

1. Mở `https://<địa-chỉ-site>/#/quan-tri`.
2. Nhập **tên đăng nhập** và **mật khẩu**.
3. Không có mật khẩu mặc định. Tài khoản đầu tiên do người cài đặt tạo trên máy chủ bằng lệnh:

   ```bash
   npm run admin:create
   ```

   Lệnh hỏi tên và mật khẩu (gõ ẩn). Mật khẩu phải có **ít nhất 12 ký tự**.
4. Sai quá 5 lần trong một phút sẽ bị tạm khoá và lùi dần (30 giây, 1 phút, 2 phút… tối đa 15 phút).
5. Phiên đăng nhập kéo dài **8 giờ**. Hết phiên thì đăng nhập lại; nút **Đăng xuất** ở góc phải.

---

## 3. Màn hình chính

Sau khi đăng nhập, thanh trên cùng có:

| Nút | Việc |
|---|---|
| **Lưu bản nháp** | Lưu mọi thay đổi đang gõ vào bản nháp. Trang công khai **chưa** đổi. |
| **Xuất bản** | Ghi bản nháp ra tệp nội dung đang dùng và tạo một phiên bản mới. Trang công khai đổi ngay. |
| **Đăng xuất** | Kết thúc phiên. |
| Chip đếm | Cho biết bao nhiêu tài liệu đang có thay đổi chưa xuất bản. |

Các tab: **Nội dung** · **Bảng số** · **Tệp và sao lưu** · **Lịch sử phiên bản** ·
**Nhật ký thao tác** · **Cài đặt**.

---

## 4. Sửa nội dung (tab Nội dung)

1. Chọn tài liệu ở cột trái (Site, Giao diện, Cao trình, Giới thiệu, Điều tiết hồ, Mực nước,
   Mô phỏng lũ, Địa hình 3D, Công trình 3D, WebGIS, Dữ liệu, Sổ mâu thuẫn, Cổng hạ du,
   Kịch bản trình chiếu).
2. Sửa trực tiếp trong form. Một số quy ước:
   - **Số** dùng dấu chấm khi nhập (ví dụ `41.1`), trang tự hiển thị kiểu Việt Nam (`41,10`).
   - **Danh sách** sửa bằng ô có dấu `|` ngăn cách (ví dụ `Tên 1 | Tên 2`).
   - **Danh sách phức tạp** (menu, mảng các mục) có nút **Thêm mục** / **Xoá** cho từng mục.
   - Chữ có định dạng như `W<sub>tb</sub>` giữ nguyên thẻ `<sub>`, `<sup>`, `<b>`, `<i>`, `<br>`.
3. Bấm **Xem trước (JSON)** để soát toàn bộ tài liệu dưới dạng dữ liệu thô; bấm **Sửa** để quay lại.
4. Bấm **Lưu bản nháp** khi muốn dừng giữa chừng — không mất thay đổi.
5. Bấm **Xuất bản** khi đã chắc chắn. Nếu nội dung sai schema (thiếu trường, sai kiểu), hệ thống
   báo đỏ và **không** ghi gì.

> Gợi ý: trước khi xuất bản lần đầu trong ngày, mở tab **Lịch sử phiên bản** xem bản trước có
> gì, để nếu cần thì khôi phục nhanh.

---

## 5. Sửa bảng số (tab Bảng số)

Áp dụng cho bốn bảng: **Z~F~V 2014**, **Z~F~V 2023**, **đường quá trình 5 trận lũ**,
**mực nước thực đo theo năm**.

### 5.1 Xuất CSV để sửa bằng Excel

1. Chọn bảng (và chọn trận lũ nếu là đường quá trình).
2. Bấm **Tải CSV**. Tệp mở được bằng Excel (có BOM UTF-8, dấu `;` phân cách, dấu phẩy thập phân).

### 5.2 Nhập CSV đã sửa

1. Sửa tệp trong Excel rồi **lưu lại dạng CSV**.
2. Bấm **Nhập CSV**, chọn tệp.
3. Hệ thống đọc, hiện **bảng cảnh báo** (nếu có) và **áp vào bản nháp** — chưa xuất bản.
4. Đọc kỹ cảnh báo rồi mới bấm **Xuất bản**.

### 5.3 Cảnh báo là gì?

Hệ thống **không tự sửa số** — chỉ nêu chỗ đáng ngờ:

| Bảng | Cảnh báo |
|---|---|
| Z~F~V | Z phải tăng dần; V phải tăng dần; F ≥ 0; nếu F > 0 thì V > 0 |
| Đường quá trình lũ | Thời gian phải tăng dần; Q ≥ 0 |
| Mực nước theo năm | Mỗi năm đúng 365 ngày (366 nếu nhuận); giá trị ngoài khoảng 15–60 m |

Nếu cảnh báo là do dữ liệu gốc (ví dụ một năm thiếu ngày), bạn có thể vẫn xuất bản — nhưng phải
ghi lý do vào **Sổ mâu thuẫn** (mục 6).

### 5.4 Ô trống nghĩa là gì?

Ô trống trong bảng mực nước = **ngày không có số liệu**, không phải "0 m". Đừng điền 0 để lấp.

---

## 6. Sổ mâu thuẫn

- Mở bằng mục **Sổ mâu thuẫn** ở menu trái (ngăn kéo trượt ra).
- Mỗi mục gồm: đại lượng, các giá trị theo từng nguồn, cách xử lý đã chọn, mã `D#` (nếu có).
- Khi hai nguồn lệch nhau, ghi **cả hai** giá trị kèm nguồn; không xoá giá trị của nguồn kia.

---

## 7. Lịch sử phiên bản

1. Tab **Lịch sử phiên bản** liệt kê mọi lần xuất bản: số, nhãn, thời điểm, người làm.
2. **So sánh**: chọn hai bản rồi bấm **So sánh** — bảng liệt kê từng đường dẫn khác nhau
   (ví dụ `site.ten`) kèm giá trị hai bên.
3. **Tải về**: tải một bản dưới dạng JSON để lưu trữ hoặc đối chiếu ngoài.
4. **Khôi phục**: đưa nội dung của bản cũ trở lại thành bản đang dùng và tạo một phiên bản mới.
   Thao tác này **xuất bản luôn**, trang công khai đổi ngay.

---

## 8. Nhật ký thao tác

Tab **Nhật ký thao tác** ghi: đăng nhập (kể cả sai), lưu nháp, xuất bản, khôi phục, đổi mật
khẩu, thay tệp, sao lưu. Dùng khi cần biết "ai đã đổi cái gì, lúc nào".

---

## 9. Tệp và sao lưu

### 9.1 Thay bộ địa hình

1. Vào **Tệp và sao lưu** → mục **Bộ địa hình**.
2. Chọn bộ cần thay; màn hình hiện **kích thước sau giải nén cần có** (ví dụ `z = 2 275 056 B`).
3. Chọn ba tệp `z`, `src`, `ho` (dạng `.bin.gz`).
4. Bấm **Tải lên**. Máy chủ kiểm: giải nén được, đúng số byte. Sai thì từ chối và nêu chính xác
   tệp nào sai, cần bao nhiêu byte.
5. Thay tệp xong, **không cần** bấm Xuất bản cho nội dung; nhưng nên ghi một dòng vào Nhật ký
   (hệ thống tự ghi) và kiểm lại màn 3D trước khi trình chiếu.

### 9.2 Thay bộ BIM

Chọn hai tệp `b64`, `eb64`; máy chủ kiểm `b64` dài đúng `nv·3·2` byte.

### 9.3 Thay ảnh

Chỉ nhận **PNG, JPEG, WebP**, tối đa 12 MB.

### 9.4 Sao lưu và khôi phục

- **Tải bản sao lưu**: tải `.zip` chứa 14 tệp JSON của nội dung đang xuất bản. Nên làm trước
  mỗi đợt sửa lớn.
- **Khôi phục từ .zip**: tải lên tệp `.zip` (thường là bản sao lưu ở trên). Hệ thống ghép phần
  có trong zip lên nội dung hiện tại, kiểm tra toàn bộ rồi mới ghi và xuất bản. Tệp lạ trong zip
  bị bỏ qua và báo lại.

---

## 10. Đổi mật khẩu

1. Tab **Cài đặt** → mục **Đổi mật khẩu**.
2. Nhập mật khẩu hiện tại và mật khẩu mới (≥ 12 ký tự).
3. Đổi xong, các phiên đăng nhập ở máy khác **bị đăng xuất** — phải đăng nhập lại.

---

## 11. Kịch bản trình chiếu

- Tài liệu **Kịch bản trình chiếu** trong tab Nội dung gồm danh sách cảnh: mã, màn, tham số,
  tiêu đề, chú thích, thời lượng (giây).
- **Chú thích chỉ được trích nội dung có sẵn** bằng biểu thức `{{đường.dẫn}}`, ví dụ
  `Mực nước dâng bình thường {{cao_trinh.mndbt}} m`. Nếu gõ một khoá không tồn tại, chữ đó hiện
  nguyên văn trên màn chiếu — đó là dấu hiệu phải sửa.
- Tham số cảnh chỉ được trỏ tới dữ liệu có thật: `nam_dia_hinh` (mã bộ địa hình),
  `hang_muc` (mã hạng mục BIM), `thoi_diem` (mã thời điểm), `tran_lu` (mã trận lũ),
  `bookmark_camera` (mã góc nhìn đặt sẵn).

---

## 12. Ngày trình chiếu — danh sách kiểm

1. Máy chủ chạy (`npm start`) hoặc mở bản offline 1 tệp.
2. Đăng nhập, bấm **Xuất bản** nếu còn thay đổi nháp.
3. Mở `#/trinh-chieu` (nút **Trình chiếu**), kiểm nhanh 3 cảnh đầu và cảnh cuối.
4. Bật **chế độ máy chiếu** (nút hình máy chiếu ở thanh trên) để chữ và panel rõ hơn.
5. Chuẩn bị **bản sao lưu .zip** và ảnh chụp các màn quan trọng phòng khi máy trục trặc.

---

## 13. Câu hỏi thường gặp

**Lưu nháp xong mở trang công khai vẫn thấy nội dung cũ?**
Đúng — phải bấm **Xuất bản**. Bản nháp chỉ để soạn.

**Xuất bản báo "Nội dung chưa hợp lệ"?**
Đọc danh sách lỗi ở dòng đỏ: thường là thiếu một trường hoặc gõ chữ vào ô số. Sửa rồi xuất bản lại;
không mất bản nháp.

**Lỡ khôi phục nhầm bản?**
Vào Lịch sử, chọn bản đúng và bấm **Khôi phục** lại. Mọi lần khôi phục đều tạo bản mới, không mất dữ liệu cũ.

**Quên mật khẩu?**
Người quản trị máy chủ tạo tài khoản mới bằng `npm run admin:create` (có thể dùng tên khác).
