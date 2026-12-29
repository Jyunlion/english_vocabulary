const weekdays = ['日', '一', '二', '三', '四', '五', '六']
const daysWithoutYear = 300
const dayMs = 24 * 60 * 60 * 1000

export function dayLabel(date: string, today: string) {
  const day = new Date(`${date}T00:00:00Z`)
  const daysAgo = Math.round((Date.parse(`${today}T00:00:00Z`) - day.getTime()) / dayMs)
  if (daysAgo === 0) return '今天'
  if (daysAgo === 1) return '昨天'
  if (daysAgo === -1) return '明天'
  const year = daysAgo > daysWithoutYear ? `${day.getUTCFullYear()} 年 ` : ''
  return `${year}${day.getUTCMonth() + 1} 月 ${day.getUTCDate()} 日（${weekdays[day.getUTCDay()]}）`
}

export function shortDayLabel(date: string, today: string) {
  const label = dayLabel(date, today)
  return label.includes('月') ? `${Number(date.slice(5, 7))}/${Number(date.slice(8))}` : label
}
