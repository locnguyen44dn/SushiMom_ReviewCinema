// Kiểu chữ dùng chung cho các trang tĩnh (Giới thiệu, Chính sách quyền riêng tư)
import './index.css'

// Ghép địa chỉ email lúc chạy để máy quét thư rác khó lấy được (HTML chỉ có dạng "tên [a] gmail.com")
document.querySelectorAll<HTMLAnchorElement>('a[data-u][data-d]').forEach(a => {
  const m = `${a.dataset.u}@${a.dataset.d}`
  a.href = `mailto:${m}`
  a.textContent = m
})
