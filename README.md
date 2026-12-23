# Rạp 0512 · SushiMom_ReviewCinema

*Phòng chiếu riêng của Hêu* — linh vật: bé Popcorn ôm vé VIP, bé Sushi ngồi trên.
Thuộc hệ sinh thái nhà Sushi, cùng SushiHouse_Roomrent và Sushi_HappyStudy.
Trang web: https://locnguyen44dn.github.io/SushiMom_ReviewCinema/
Logo vẽ bằng SVG trong `design/logo-v2.html` (mở `#B`, `#C`, `#M` để xuất icon 512px).

Trang xem video review / tóm tắt phim Hàn, phim Trung từ các kênh YouTube yêu thích.
Chạy hoàn toàn miễn phí: GitHub Actions + GitHub Pages + RSS YouTube (+ Firebase tuỳ chọn).

## Chạy thử
    npm install
    npm run fetch     # lấy video mới
    npm run dev

## Thêm / bớt kênh
Sửa `channels.json` (`country`: `han` | `trung` | `khac` là nhãn mặc định của kênh,
tiêu đề có chữ "phim Hàn" / "phim Trung" sẽ tự được gắn đúng nhãn).
Lấy channel ID: mở trang kênh → xem nguồn trang → tìm `canonical` (dạng `UC...`).

## Trang riêng cho từng phim
Lúc build, mỗi phim (các video đã gom thành một thẻ phim) có một trang tĩnh `phim/<slug>.html`,
kèm trang danh sách `phim/`, `sitemap.xml` và `robots.txt` (plugin `rap-film-pages` trong
`vite.config.ts`, nội dung trang ở `src/film-pages.ts`). Nút "Xem trong Rạp" mở app ở `./?v=<id video>`.
Nhận xét tự viết cho từng phim: thêm file vào `reviews/` (xem `reviews/_huong-dan.md`).

## Xem trên TV Xiaomi
- Cách 1 (khuyên dùng): trên điện thoại bấm "Mở YouTube / Cast" → bấm biểu tượng Cast.
- Cách 2: mở web bằng trình duyệt trên TV, thêm `?tv` vào cuối link để bật giao diện TV
  (chữ to, điều khiển bằng phím mũi tên trên remote).

## Đồng bộ giữa các thiết bị (Firebase project `phim-cua-em`)
- Đăng nhập bằng email + mật khẩu (nút 🔑 trên cùng). Không đăng nhập vẫn xem được, chỉ lưu trên máy đó.
- Chỉ các UID trong `firestore.rules` mới đọc/ghi được. Thêm người: Firebase console → Authentication →
  Add user → copy UID → thêm vào `firestore.rules` → `npx firebase-tools deploy --only firestore:rules`.
- Cấu hình web nằm ở `src/firebase-config.ts` (được phép công khai).

## Cài lên điện thoại
- iPhone: mở link bằng Safari → Chia sẻ → Thêm vào MH chính.
- Android: Chrome → ⋮ → Cài đặt ứng dụng.
- Đổi file trong `public/` (icon, manifest) thì tăng `CACHE` trong `public/sw.js`.

---
© 2026 LocNguyen. Bảo lưu mọi quyền — xem `LICENSE`.
