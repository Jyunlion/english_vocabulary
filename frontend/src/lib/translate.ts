export function translateURL(text: string) {
  return `https://translate.google.com/?${new URLSearchParams({ sl: 'auto', tl: 'zh-TW', op: 'translate', text })}`
}
