export function monthOf(date: string) {
  return date.slice(0, 7)
}

export function monthTitle(month: string) {
  const [year, number] = month.split('-').map(Number)
  return `${year} 年 ${number} 月`
}

export function neighborMonth(month: string, offset: 1 | -1) {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7)
}

export function daysOf(month: string) {
  const [year, number] = month.split('-').map(Number)
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate()
  return {
    blanks: new Date(Date.UTC(year, number - 1, 1)).getUTCDay(),
    dates: Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`),
  }
}

export const weekdays = ['日', '一', '二', '三', '四', '五', '六']
