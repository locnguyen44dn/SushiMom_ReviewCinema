// Giờ & ngày theo giờ Việt Nam. Xem thử: ?h=22 (giờ), ?bday (chế độ sinh nhật).
const q = new URLSearchParams(location.search)

export function vnNow() {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: 'numeric', day: 'numeric', month: 'numeric', hourCycle: 'h23' }).formatToParts(new Date())
  const get = (t: string) => +(parts.find(p => p.type === t)?.value ?? 0)
  return { h: q.has('h') ? +q.get('h')! : get('hour'), d: get('day'), m: get('month') }
}

export const isBirthday = () => q.has('bday') || (vnNow().d === 5 && vnNow().m === 12)

type Line = { emoji: string; title: string; sub: string }
const SLOTS: { from: number; to: number; lines: Line[] }[] = [
  { from: 5, to: 10, lines: [
    { emoji: '☀️', title: 'Chào buổi sáng, Hêu ơi', sub: 'Một tập review nhẹ nhàng cho ngày mới nhé.' },
    { emoji: '🌤️', title: 'Sáng rồi nè Hêu', sub: 'Pha ly cà phê rồi vào rạp thôi.' },
  ] },
  { from: 10, to: 13, lines: [
    { emoji: '🍱', title: 'Trưa rồi, Hêu nghỉ ngơi xem phim nha', sub: 'Ăn trưa xong làm một tập cho vui.' },
    { emoji: '🍜', title: 'Giờ nghỉ trưa của Hêu đây', sub: 'Rạp 0512 mở cửa suất trưa.' },
  ] },
  { from: 13, to: 17, lines: [
    { emoji: '🍿', title: 'Chiều nay Hêu xem gì nè?', sub: 'Bé Popcorn chuẩn bị sẵn bắp rồi.' },
    { emoji: '🧋', title: 'Chiều chiều, trà sữa với phim nha Hêu', sub: 'Có phim mới vừa lên rạp đó.' },
  ] },
  { from: 17, to: 22, lines: [
    { emoji: '🎬', title: 'Tối rồi, Rạp 0512 mở cửa đón Hêu', sub: 'Ghế VIP đã sẵn sàng, mời chị Hêu vào rạp.' },
    { emoji: '🌆', title: 'Tối nay Hêu muốn xem phim gì?', sub: 'Cả rạp hôm nay chỉ chiếu cho Hêu.' },
  ] },
  { from: 22, to: 29, lines: [
    { emoji: '🌙', title: 'Khuya rồi đó Hêu ơi', sub: 'Xem một tập thôi rồi ngủ ngon nha.' },
    { emoji: '😴', title: 'Muộn rồi nè Hêu', sub: 'Bé Sushi đi ngủ rồi, Hêu cũng nghỉ sớm nha.' },
  ] },
]

export function greeting(): Line {
  const { h, d, m } = vnNow()
  const hh = h < 5 ? h + 24 : h
  const slot = SLOTS.find(s => hh >= s.from && hh < s.to) ?? SLOTS[3]
  return slot.lines[(d + m) % slot.lines.length] // đổi câu theo ngày, cả ngày giữ nguyên
}
