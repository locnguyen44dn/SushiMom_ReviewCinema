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

File bắt đầu bằng `_` (như file này) sẽ bị bỏ qua.
