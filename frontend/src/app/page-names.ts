import { matchPath } from 'react-router'
import { listName } from '@/features/learned/list-names'
import { studyDay } from '@/lib/kept-today'

const names: [path: string, name: string][] = [
  ['/', '今天'],
  ['/study', '每天的份'],
  ['/exam', '小考'],
  ['/listen/:words', '連續播放'],
  ['/book', '全書'],
  ['/book/known', '挑出早就會的'],
  ['/book/postponed', '放到最後的單字'],
  ['/book/:sectionId', '一組單字'],
  ['/book/:sectionId/practice', '練習這一組'],
  ['/book/:sectionId/related/practice', '練習這一組的衍生、同義字'],
  ['/book/:sectionId/listen', '連續播放'],
  ['/pages/:page/practice', '練習這一頁'],
  ['/pages/:page/listen', '連續播放'],
  ['/readings/:readingId', '短文'],
  ['/readings/:readingId/practice', '練習這篇的單字'],
  ['/readings/:readingId/listening', '只用聽的'],
  ['/readings/:readingId/gaps', '段落填空'],
  ['/readings/:readingId/questions', '閱讀測驗'],
  ['/readings/:readingId/cloze', '文意選填'],
  ['/readings/:readingId/edit', '修改文章'],
  ['/articles/new', '貼上英文文章'],
  ['/affixes', '字首字根一覽表'],
  ['/learned', '練習'],
  ['/calendar', '學習紀錄'],
  ['/guides/:guideId', '書裡的說明'],
  ['/sentences', '留下來的句子'],
  ['/import', '匯入與備份'],
]

export function pageName(pathname: string) {
  const practice = matchPath('/practice/:words', pathname)?.params.words
  if (practice) return listName(practice, studyDay())
  return names.find(([path]) => matchPath(path, pathname))?.[1]
}
