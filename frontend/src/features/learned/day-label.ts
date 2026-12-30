import { calendarDay, clockTime } from '@/lib/kept-today'

const weekdays = ['日', '一', '二', '三', '四', '五', '六']
const daysWithoutYear = 300
const dayMs = 24 * 60 * 60 * 1000

export function dayLabel(date: string, today: string) {
  const daysAgo = daysBetween(date, today)
  if (daysAgo === 0) return '今天'
  if (daysAgo === 1) return '昨天'
  if (daysAgo === -1) return '明天'
  return dateLabel(date, today)
}

function daysBetween(date: string, today: string) {
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / dayMs)
}

function dateLabel(date: string, today: string) {
  const day = new Date(`${date}T00:00:00Z`)
  const year = daysBetween(date, today) > daysWithoutYear ? `${day.getUTCFullYear()} 年 ` : ''
  return `${year}${day.getUTCMonth() + 1} 月 ${day.getUTCDate()} 日（${weekdays[day.getUTCDay()]}）`
}

export function shortDayLabel(date: string, today: string) {
  const label = dayLabel(date, today)
  return label.includes('月') ? `${Number(date.slice(5, 7))}/${Number(date.slice(8))}` : label
}

export type Moment = { date: string; at?: Date }

export function dayOfMoment({ date, at }: Moment, today: string) {
  const label = dayLabel(date, today)
  return at && label.includes('月') ? dateLabel(calendarDay(at), today) : label
}

export function momentLabel(moment: Moment, today: string) {
  const day = dayOfMoment(moment, today)
  if (!moment.at) return day
  const isAfterMidnight = !day.includes('月') && calendarDay(moment.at) !== moment.date
  return `${day}${isAfterMidnight ? '半夜' : ''} ${clockTime(moment.at)}`
}
