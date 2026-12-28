const joinedGap = 2

export function describePages(pages: number[]) {
  const ranges = pages.reduce<[number, number][]>((found, page) => {
    const last = found.at(-1)
    if (last && page - last[1] <= joinedGap) return [...found.slice(0, -1), [last[0], page]]
    return [...found, [page, page]]
  }, [])
  return `第 ${ranges.map(([from, to]) => (from === to ? from : `${from} 到 ${to}`)).join('、')} 頁`
}
