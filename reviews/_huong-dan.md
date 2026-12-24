# Viết nhận xét cho trang phim

Mỗi phim ở rạp có một trang riêng: `https://rap0512.web.app/phim/<slug>.html`
(xem tất cả ở https://rap0512.web.app/phim/). Muốn thêm nhận xét của bạn cho phim nào:

1. Mở trang phim đó, chép phần `<slug>` trong địa chỉ (đoạn giữa `phim/` và `.html`).
2. Tạo file `reviews/<slug>.md` trong thư mục này. Đặt tên theo id video YouTube
   của một phần bất kỳ trong phim cũng được (vd. `reviews/QfuAS1XfaQE.md`); cách này
   không bị lệch nếu tên phim đổi.
3. Viết nhận xét bằng chữ thường, cách đoạn bằng một dòng trống. Có thể dùng:
   - `## Tiêu đề nhỏ`
   - `- gạch đầu dòng`
   - `**chữ đậm**`, `*chữ nghiêng*`, `[chữ](https://link)`
4. Commit + push. Lần deploy kế tiếp trang phim sẽ có mục "Nhận xét của Rạp".

Trang có nhận xét mới được đưa vào sitemap cho Google lập chỉ mục và được hiện quảng cáo.
Trang chỉ có danh sách video thì để `noindex` (Google không xếp hạng), vì nội dung
chép từ tiêu đề YouTube bị AdSense coi là nội dung mỏng.

Gợi ý để bài có giá trị (khoảng 300 chữ trở lên): phim kể về gì (không tiết lộ hết),
điểm hay / chưa hay, hợp với ai, nên xem bản review của kênh nào, so với phim cùng thể loại.
Hãy tự viết: bài chép từ nơi khác hoặc nhờ AI viết hàng loạt dễ bị Google đánh giá thấp.

## Nhờ agent viết và thẩm định

Trong Claude Code (mở ở thư mục dự án):

1. "Dùng agent viet-nhan-xet-phim viết nhận xét cho phim <slug hoặc link trang phim>"
   → bài nháp ở `reviews/_nhap/<slug>.md`, kèm bảng nguồn.
2. "Dùng agent tham-dinh-nhan-xet thẩm định reviews/_nhap/<slug>.md"
   → bảng điểm 100, lỗi chặn, kiểm chứng sự kiện, danh sách cần sửa.
3. Chưa ĐẠT thì nhờ agent viết sửa theo báo cáo, thẩm định lại.
4. Bạn tự điền mục "Cảm nhận của Rạp" (hoặc xoá mục đó), rồi chuyển file sang `reviews/<slug>.md`, commit + push.
   Bài còn `[[CẦN BỔ SUNG` sẽ không được đăng.

Chuẩn và thang điểm chung của hai agent: `reviews/_chuan-bai-nhan-xet.md`.

## Bản nháp tự động mỗi ngày

Một tác vụ đám mây chạy mỗi ngày: chọn 1 phim mới nổi chưa có nhận xét (`node scripts/pick-film.mjs`),
viết, thẩm định, sửa, rồi đẩy bản nháp lên nhánh `claude/nhap-tu-dong` và mở/cập nhật PR vào `main`.
Quy trình chi tiết ở `reviews/_tu-dong.md`. Phim không viết được ghi vào `reviews/_bo-qua.txt`.
Bản nháp vẫn cần bạn viết Cảm nhận rồi chuyển sang `reviews/` mới được đăng.

File hoặc thư mục bắt đầu bằng `_` (như file này, `_nhap/`) sẽ bị bỏ qua khi build.
