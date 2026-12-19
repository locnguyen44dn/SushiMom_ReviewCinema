# Phim Của Em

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

## Xem trên TV Xiaomi
- Cách 1 (khuyên dùng): trên điện thoại bấm "Mở YouTube / Cast" → bấm biểu tượng Cast.
- Cách 2: mở web bằng trình duyệt trên TV, thêm `?tv` vào cuối link để bật giao diện TV
  (chữ to, điều khiển bằng phím mũi tên trên remote).

## Bật đồng bộ giữa các thiết bị (Firebase, miễn phí)
1. console.firebase.google.com → tạo project → Build → Firestore Database → Create (production mode).
2. Firestore → Rules → dán nội dung `firestore.rules` → Publish.
3. Project settings → Your apps → Web app → lấy `apiKey`, `projectId`, `appId`.
4. GitHub repo → Settings → Secrets → Actions: thêm `VITE_FB_API_KEY`, `VITE_FB_PROJECT_ID`, `VITE_FB_APP_ID`.
5. Trên web bấm ⚙️ → "Tạo mã mới" → nhập cùng mã đó trên TV / Mac / điện thoại.
