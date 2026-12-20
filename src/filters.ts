export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

// Thể loại đoán theo từ khoá trong tiêu đề (đã bỏ dấu). Một phim có thể thuộc nhiều thể loại.
const G: [id: string, icon: string, label: string, words: string][] = [
  ['tinhcam', '💕', 'Tình cảm', 'phai long|si tinh|si me|tinh yeu|tinh dau|hon nhan|ket hon|thanh hon|lien hon|cuoi nham|cuoi truoc|ngon tinh|yeu tham|nguoi yeu|hen ho|ly hon|ngoai tinh|oan gia|mo tinh|theo duoi|yeu dien cuong|so yeu|chua lanh|cung chieu|ngot sung|nam than|bay tinh|crush|yeu mot nguoi|soai ca|luoi tinh|tan hon|lam chong|hon phu|ban trai|ban gai|goa phu|tinh sai|phong long|falls for|in love|romance|bewitched|widow|dep trai|dien trai|than tuong'],
  ['tongtai', '💼', 'Tổng tài · Hào môn', 'tong tai|hao mon|tai phiet|chu tich|tap doan|thien kim|thieu gia|giam doc|ty phu|trieu phu|ceo|dai gia|than phan|tieu thu|ba chu|chairwoman|tycoon|heir|nguoi thua ke|thua ke|nghin ty|tram trieu|trieu te|chu nhan|vo sep|de che'],
  ['cotrang', '🏯', 'Cổ trang · Tiên hiệp', 'co trang|vuong gia|hoang de|thai tu|cong chua|hoang hau|cung dau|kiem hiep|tien hiep|tu tien|tien mon|tong mon|cac tong|lao to|lieu trai|trieu dinh|kinh thanh|vuong phi|hoang thuong|phi tan|thai hau|tuong quan|hoang tu|xuong nui|y thuat|tham quan|bien ai|nha hoan|quan y|tien tuyen|ga thay|doi hon|vuong quoc|no le|thien co|prince|lady'],
  ['xuyen', '🌀', 'Xuyên không · Trọng sinh', 'xuyen khong|xuyen sach|xuyen ve|xuyen den|xuyen vao|he thong|trong sinh|song lai|hoi sinh|kiep truoc|quay ve qua khu'],
  ['giadinh', '🏠', 'Gia đình', 'gia dinh|con ruot|con nuoi|me chong|nang dau|con re|nha vo|nha chong|that lac|bao mau|me ke|cha ruot|me ruot|bo me|bo gia|phu bac|tieu tam|chinh that|anh trai|em trai|em gai|chi ca|ngay cuoi|anh em ruot|kiem soat|ong chong|nguoi vo|vo va con|cha mat|ba noi|nuoi con|chia nha|o nho|dua con|husband|family|child|the other woman'],
  ['hanhdong', '🔫', 'Hành động · Phá án', 'hanh dong|hinh su|sat nhan|sat thu|canh sat|mafia|bang dang|giang ho|vuot nguc|dac vu|dac nhiem|linh danh thue|ban tia|sieu trom|bao thu|tra thu|toi pham|toi loi|dieu tra|ong trum|bat coc|lat do|ngoi tu|hung thu|nghi pham|pha an|truy lung|bao ke|the gioi ngam|khung bo|xa sung|ten cuop|lua dao|thi the|iq|killer|crime|lawyer|judge|con artist|hunted|revenge|bounty hunter|delinquent|san duoi|bi mat'],
  ['kinhdi', '👻', 'Kinh dị', 'kinh di|loi nguyen|nguyen rua|ma ca rong|hon ma|oan hon|ac quy|ac ma|zombie|xac song|tam linh|ma am|ma nu|bai tha ma|horror|dang so|truyen thuyet|nha ma|tru ta|bat ma|thanh quy|deu co quy|ghost|evil|predator|demon|se chec'],
  ['hocduong', '🎒', 'Học đường', 'hoc duong|hoc sinh|nam sinh|nu sinh|ban hoc|truong hoc|trung hoc|lop hoc|dai hoc|sinh vien|ban than|hoc them|trum truong|bat nat|hoc gioi|ca truong|juvenile|school'],
  ['sinhton', '🎲', 'Sinh tồn · Đấu trí', 'sinh ton|sinh tu|tro choi|mac ket|tan the|tham hoa|show truyen hinh|van poker|thoat khoi|vong lap|mot dem|dau bep|thi dau|cuoc thi'],
  ['sieunang', '🦸', 'Viễn tưởng · Siêu năng lực', 'vien tuong|sieu nang luc|di nang|sieu pham|sieu anh hung|than duoc|vu tru|da vu tru|nghe hieu|bao vat|linh tuyen|mcu|avengers|marvel|dune|supernatural|superpower'],
  ['nucuong', '💪', 'Nữ cường · Vả mặt', 'va mat|nu cuong|ep chia|ep tra|bi sa thai|bi an va|bi danh mang|phan don|dut ao|dut khoat|tinh ngo|chiu nhuc|nhan nhin|co gai buong tay|mo loi|co lot xac|lot xac tro ve|lot xac ban than|doi ca von|thanh cong ruc ro'],
  ['tamly', '🧠', 'Tâm lý · Xã hội', 'tam ly|xa hoi(?! den)|bat hanh|nguoi ngheo|song ra sao|cam giac|tiet kiem|dong tinh|loi ich ca nhan|thay doi the gioi|tham vong|nguoi khuan vac|nuoi duoc'],
  ['hoathinh', '🎨', 'Hoạt hình', "hoat hinh|anime|pixar|disney|dreamworks|ghibli|doraemon|nobita|cartoon|animation|animated|meatballs|bug's life|toy story|shrek|frozen|kung fu panda|zootopia|inside out|minions|despicable me|spirited away"],
]
export const GENRES = G.map(([id, icon, label]) => ({ id, icon, label }))
const RX = G.map(([id, , , w]) => [id, new RegExp(`\\b(${w})\\b`)] as const)
export const genresOf = (normTitle: string) => RX.filter(([, r]) => r.test(normTitle)).map(([id]) => id)
