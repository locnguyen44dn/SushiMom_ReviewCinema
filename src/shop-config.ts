// ===== Góc mua sắm (Shopee) & Ủng hộ (VietQR) — chỉnh ở đây =====
// Để trống thì phần đó tự ẩn. Xem thử trước khi điền: thêm ?shopdemo vào link.

export type ShopItem = {
  name: string          // tên ngắn hiện trên thẻ
  url: string           // link tiếp thị liên kết (dạng https://s.shopee.vn/...), tạo ở affiliate.shopee.vn
  img?: string          // link ảnh sản phẩm (chuột phải ảnh trên Shopee → Sao chép địa chỉ ảnh); bỏ trống thì hiện emoji
  emoji?: string        // dùng khi không có ảnh
  price?: string        // vd '89.000đ' — chỉ để hiển thị, nhớ cập nhật khi giá đổi
  // Hiện cho phim nào (bỏ trống = mọi phim):
  //   nước: 'han' | 'trung' | 'nhat' | 'khac'   ·   thể loại: id trong src/filters.ts (vd 'kinhdi', 'cotrang', 'hoathinh')
  for?: string[]
  keywords?: string[]   // từ trong tên phim (không cần dấu); khớp thì được ưu tiên lên đầu
}

export const SHOP: { title: string; max: number; items: ShopItem[] } = {
  title: 'Góc ăn vặt & đồ xem phim',
  max: 4, // số món hiện dưới trình phát
  items: [
    // Ví dụ:
    // { name: 'Bỏng ngô caramel', url: 'https://s.shopee.vn/xxxx', emoji: '🍿', price: '45.000đ' },
    // { name: 'Mì cay Hàn Quốc', url: 'https://s.shopee.vn/xxxx', emoji: '🍜', for: ['han'] },
    // { name: 'Trà sữa đóng chai', url: 'https://s.shopee.vn/xxxx', emoji: '🧋', for: ['trung'] },
    // { name: 'Đèn ngủ cảm ứng', url: 'https://s.shopee.vn/xxxx', emoji: '💡', for: ['kinhdi'] },
  ],
}

// Ủng hộ qua chuyển khoản. Cách 1: điền ngân hàng + số tài khoản, mã QR tự tạo qua img.vietqr.io.
// Cách 2: chép ảnh QR từ app ngân hàng / MoMo vào thư mục public/ rồi điền qrImage (vd './qr.png').
export const DONATE = {
  bank: '',        // mã ngân hàng theo VietQR: VCB, TCB, MB, ACB, BIDV, ICB (VietinBank), VPB, TPB...
  bankName: '',    // tên hiện cho người xem, vd 'Vietcombank'
  account: '',     // số tài khoản
  holder: '',      // tên chủ tài khoản, IN HOA KHÔNG DẤU, vd 'NGUYEN VAN A'
  note: 'Ung ho Rap 0512', // nội dung chuyển khoản điền sẵn (không dấu)
  amounts: [20000, 50000, 100000], // nút chọn nhanh số tiền (chỉ dùng với cách 1)
  qrImage: '',
  label: 'Mời Rạp 0512 ly trà sữa',
}
