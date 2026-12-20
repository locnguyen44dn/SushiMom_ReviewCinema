export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

// Thể loại đoán theo từ khoá trong tiêu đề (đã bỏ dấu). Một phim có thể thuộc nhiều thể loại.
const G: [id: string, icon: string, label: string, words: string][] = [
  ['tinhcam', '💕', 'Tình cảm', 'phai long|si tinh|si me|tinh yeu|tinh dau|hon nhan|ket hon|thanh hon|lien hon|cuoi nham|cuoi truoc|ngon tinh|yeu tham|nguoi yeu|hen ho|ly hon|ngoai tinh|oan gia|mo tinh|theo duoi|yeu dien cuong|so yeu|chua lanh|cung chieu|ngot sung|nam than|bay tinh|crush'],
  ['tongtai', '💼', 'Tổng tài · Hào môn', 'tong tai|hao mon|tai phiet|chu tich|tap doan|thien kim|thieu gia|giam doc|ty phu|trieu phu|ceo|dai gia|than phan|tieu thu|ba chu'],
  ['cotrang', '🏯', 'Cổ trang · Tiên hiệp', 'co trang|vuong gia|hoang de|thai tu|cong chua|hoang hau|cung dau|kiem hiep|tien hiep|tu tien|tien mon|tong mon|cac tong|lao to|lieu trai|trieu dinh|kinh thanh|vuong phi|hoang thuong|phi tan|thai hau|tuong quan|hoang tu|xuong nui|y thuat|tham quan|bien ai'],
  ['xuyen', '🌀', 'Xuyên không · Trọng sinh', 'xuyen khong|xuyen sach|xuyen ve|xuyen den|xuyen vao|he thong|trong sinh|song lai|hoi sinh|kiep truoc|quay ve qua khu'],
  ['giadinh', '🏠', 'Gia đình', 'gia dinh|con ruot|con nuoi|me chong|nang dau|con re|nha vo|nha chong|that lac|bao mau|me ke|cha ruot|me ruot|bo me|bo gia|phu bac|tieu tam|chinh that|anh trai|em trai|em gai|chi ca|ngay cuoi'],
  ['hanhdong', '🔫', 'Hành động · Hình sự', 'hanh dong|hinh su|sat nhan|sat thu|canh sat|mafia|bang dang|giang ho|vuot nguc|dac vu|dac nhiem|linh danh thue|ban tia|sieu trom|bao thu|tra thu|toi pham|toi loi|dieu tra|ong trum|bat coc|lat do|ngoi tu'],
  ['kinhdi', '👻', 'Kinh dị', 'kinh di|loi nguyen|nguyen rua|ma ca rong|hon ma|oan hon|ac quy|ac ma|zombie|xac song|tam linh|ma am|ma nu|bai tha ma|horror|dang so|truyen thuyet'],
  ['hocduong', '🎒', 'Học đường', 'hoc duong|hoc sinh|nam sinh|nu sinh|ban hoc|truong hoc|trung hoc|lop hoc|dai hoc|sinh vien|ban than|hoc them'],
  ['sinhton', '🎲', 'Sinh tồn', 'sinh ton|sinh tu|tro choi|mac ket|tan the|tham hoa|show truyen hinh|van poker'],
]
export const GENRES = G.map(([id, icon, label]) => ({ id, icon, label }))
const RX = G.map(([id, , , w]) => [id, new RegExp(`\\b(${w})\\b`)] as const)
export const genresOf = (normTitle: string) => RX.filter(([, r]) => r.test(normTitle)).map(([id]) => id)
