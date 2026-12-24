# Quy trình tự động viết bản nháp nhận xét (tác vụ đám mây, mỗi ngày 1 bài)

File này là hướng dẫn cho agent chạy theo lịch. Sửa file này để đổi cách làm, không cần sửa tác vụ.
Kết quả chỉ là **bản nháp** trong `reviews/_nhap/`. Không bao giờ tự đăng: chủ rạp đọc lại, viết mục
"Cảm nhận của Rạp", rồi tự chuyển file sang `reviews/`.

## 1. Chuẩn bị

```bash
npm ci
git fetch origin
# Nhánh gom bản nháp tự động. Có rồi thì nối tiếp (merge main vào, không rebase, không force push), chưa có thì tạo từ main
if git rev-parse -q --verify origin/claude/nhap-tu-dong >/dev/null; then
  git checkout -B claude/nhap-tu-dong origin/claude/nhap-tu-dong && git merge --no-edit origin/main
else
  git checkout -B claude/nhap-tu-dong origin/main
fi
npx vite build        # tạo dist/phim và danh sách phim cho bước 2 (cảnh báo [[CẦN BỔ SUNG]] là bình thường)
```

## 2. Chọn 1 phim

`node scripts/pick-film.mjs` in tối đa 20 ứng viên: phim có video mới trong 7 ngày, chưa có nhận xét hay
bản nháp, không phải Phim AI, không nằm trong `reviews/_bo-qua.txt`. Mỗi dòng: slug, số kênh, số video, loại,
nước, ngày, tên.

Chọn **một** phim theo thứ tự ưu tiên:
1. Xác định được chắc chắn là phim/phim bộ nào (tên gốc, năm, hãng/đài/nền tảng) và có nguồn phê bình hoặc
   thông tin đáng tin (Wikipedia, báo, trang điểm). Không đủ thì bỏ qua.
2. Đang "hot": được nhiều kênh review, mới ra rạp hoặc mới lên nền tảng, nổi tiếng (tra web nếu cần).
3. Ưu tiên phim lẻ, phim bộ nổi tiếng hơn phim ngắn hay chuỗi video đăng tập.

Không dùng: phim ngắn trôi nổi không rõ nguồn, video tổng hợp nhiều phim, video chỉ là cảnh cắt hay tin tức.

Ứng viên đã xem mà không dùng được thì thêm một dòng vào `reviews/_bo-qua.txt`:
`<slug>  # <lý do ngắn>, <ngày>` để lần sau khỏi xét lại. Thử tối đa 6 ứng viên; không có phim nào hợp
thì chỉ commit `_bo-qua.txt` (nếu có thay đổi) rồi kết thúc.

## 3. Viết, thẩm định, sửa

Dùng đúng hai agent trong `.claude/agents/`:
1. `viet-nhan-xet-phim`: viết mới cho slug đã chọn, theo `reviews/_chuan-bai-nhan-xet.md`, lưu vào
   `reviews/_nhap/<slug>.md`. Thân bài dưới 790 chữ. Giữ dòng `[[CẦN BỔ SUNG: …]]` ở mục Cảm nhận.
2. `tham-dinh-nhan-xet`: thẩm định bản nháp, lấy báo cáo (điểm, lỗi chặn, mục cần sửa).
3. `viet-nhan-xet-phim` ở chế độ **SỬA THEO THẨM ĐỊNH**: đưa nguyên các mục cần sửa của báo cáo.
4. Nếu lần thẩm định đầu là KHÔNG ĐẠT hoặc có lỗi chặn: thẩm định lại một lần sau khi sửa. Vẫn KHÔNG ĐẠT thì
   xoá bản nháp, thêm slug vào `_bo-qua.txt` kèm lý do, không commit bản nháp đó.

Ở đầu bản nháp không thêm gì ngoài nội dung bài. Ghi điểm và tóm tắt thẩm định vào mô tả PR, không vào file.

## 4. Đẩy lên và mở PR

```bash
git add reviews/_nhap/ reviews/_bo-qua.txt
git commit -m "Nháp tự động: <tên phim> (<điểm>/100)"
git push -u origin claude/nhap-tu-dong
```

Nếu chưa có PR mở cho nhánh `claude/nhap-tu-dong` thì mở PR vào `main`, tiêu đề
"Bản nháp nhận xét tự động". Có rồi thì thêm một bình luận. Nội dung: tên phim, slug, điểm thẩm định lần cuối,
các mục đã sửa, các điểm còn ngờ (nguồn mâu thuẫn, thông tin chưa kiểm chứng), và nhắc chủ rạp viết Cảm nhận
trước khi chuyển sang `reviews/`. Không có công cụ mở PR thì chỉ push nhánh và ghi điều này vào kết quả.

## Tuyệt đối không

- Không commit vào `main`, không merge PR, không push --force lên nhánh khác.
- Không tạo hay sửa file `reviews/*.md` ngoài `reviews/_nhap/` (trừ `reviews/_bo-qua.txt`).
- Không xoá hay điền dòng `[[CẦN BỔ SUNG …]]`; không viết cảm nhận thay chủ rạp.
- Không sửa mã nguồn, workflow, dữ liệu video, cấu hình agent.
- Không vượt tường chặn truy cập (proxy, đổi IP, giả mạo) khi trang nguồn trả 403; dùng nguồn khác.
- Mỗi lần chạy chỉ một bản nháp.
