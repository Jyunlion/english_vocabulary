import { useEffect, useLayoutEffect, useState } from 'react'
import { QueryCache, QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Link, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { navSection } from './nav-section'
import { QueryState } from '@/components/query-state'
import { LoginPage } from '@/features/auth/login-page'
import { AffixesPage } from '@/features/book/affixes-page'
import { BookPage } from '@/features/book/book-page'
import { GuidePage } from '@/features/book/guide-page'
import { KnownWordsPage } from '@/features/book/known-words-page'
import { PostponedWordsPage } from '@/features/book/postponed-words-page'
import { EditArticlePage } from '@/features/book/edit-article-page'
import { KeptSentencesPage } from '@/features/book/kept-sentences-page'
import { NewArticlePage } from '@/features/book/new-article-page'
import { ListeningPage } from '@/features/book/listening-page'
import { ReadingPage } from '@/features/book/reading-page'
import { SectionPage } from '@/features/book/section-page'
import { ImportPage } from '@/features/import/import-page'
import { CalendarPage } from '@/features/learned/calendar-page'
import { ClozePage } from '@/features/learned/cloze-page'
import { ExamPage } from '@/features/learned/exam-page'
import { LearnedPage } from '@/features/learned/learned-page'
import { ListenPage, SectionListenPage, BookPageListenPage } from '@/features/learned/listen-page'
import { BookPagePracticePage, AffixPracticePage, BeyondWordsPage, ExamPracticePage, ListeningPracticePage, MissedUsesPage, MixedUsesPage, RelatedTermsPage, PracticePage, ReadingPracticePage, SavedWordsPage, SectionRelatedTermsPage, SectionPracticePage } from '@/features/learned/practice-page'
import { GapsPage } from '@/features/learned/gaps-page'
import { QuestionsPage } from '@/features/learned/questions-page'
import { keptSession } from '@/features/study/kept-session'
import { StudyPage } from '@/features/study/study-page'
import { TodayPage } from '@/features/today/today-page'
import { api, ApiError, signedOutEvent } from '@/lib/api'
import { forgetKept } from '@/lib/kept-today'
import { sendWaiting } from '@/lib/outbox'
import { recordProblem } from '@/lib/problems'
import { keptSummary } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { useVisitedPages } from '@/lib/use-way-back'
import { LookupLayer } from './lookup-layer'

const signedOutKey = 'signed-out'

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            if (!(error instanceof ApiError)) recordProblem('資料讀不出來', error)
          },
        }),
        defaultOptions: { queries: { retry: (count, error) => !(error instanceof ApiError && error.status > 0) && count < 2 }, mutations: { networkMode: 'always' } },
      }),
  )
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <LookupLayer>
          <Gate />
        </LookupLayer>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

function Gate() {
  useVisitedPages()
  const queryClient = useQueryClient()
  const session = useQuery({ queryKey: ['session'], queryFn: isSignedIn, initialData: lastKnownSession, staleTime: Infinity, networkMode: 'always' })

  useEffect(() => {
    function signedOut() {
      forgetKept()
      localStorage.setItem(signedOutKey, 'true')
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' })
      queryClient.setQueryData(['session'], false)
    }
    window.addEventListener(signedOutEvent, signedOut)
    return () => window.removeEventListener(signedOutEvent, signedOut)
  }, [queryClient])

  useEffect(() => {
    if (session.data) void sendWaiting()
  }, [session.data])

  function signedIn() {
    localStorage.removeItem(signedOutKey)
    queryClient.setQueryData(['session'], true)
  }

  if (!session.isSuccess) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-10">
        <QueryState query={session}>{() => null}</QueryState>
      </main>
    )
  }
  if (!session.data) return <LoginPage onSignedIn={signedIn} />
  return (
    <Routes>
      <Route path="/study" element={<StudyPage />} />
      <Route path="/exam" element={<ExamPage />} />
      <Route path="/practice/related" element={<RelatedTermsPage />} />
      <Route path="/practice/beyond" element={<BeyondWordsPage />} />
      <Route path="/practice/affixes" element={<AffixPracticePage />} />
      <Route path="/practice/saved" element={<SavedWordsPage />} />
      <Route path="/practice/listening" element={<ListeningPracticePage />} />
      <Route path="/practice/mixed-uses" element={<MixedUsesPage />} />
      <Route path="/practice/missed-uses" element={<MissedUsesPage />} />
      <Route path="/practice/exam" element={<ExamPracticePage />} />
      <Route path="/practice/:words" element={<PracticePage />} />
      <Route path="/listen/:words" element={<ListenPage />} />
      <Route path="/book/:sectionId/practice" element={<SectionPracticePage />} />
      <Route path="/book/:sectionId/related/practice" element={<SectionRelatedTermsPage />} />
      <Route path="/book/:sectionId/listen" element={<SectionListenPage />} />
      <Route path="/pages/:page/practice" element={<BookPagePracticePage />} />
      <Route path="/pages/:page/listen" element={<BookPageListenPage />} />
      <Route path="/readings/:readingId/practice" element={<ReadingPracticePage />} />
      <Route path="/readings/:readingId/listening" element={<ListeningPage />} />
      <Route path="/readings/:readingId/gaps" element={<GapsPage />} />
      <Route path="/readings/:readingId/questions" element={<QuestionsPage />} />
      <Route path="/readings/:readingId/cloze" element={<ClozePage />} />
      <Route element={<Shell />}>
        <Route path="/" element={<TodayPage onSignedOut={() => window.dispatchEvent(new Event(signedOutEvent))} />} />
        <Route path="/book" element={<BookPage />} />
        <Route path="/book/known" element={<KnownWordsPage />} />
        <Route path="/book/postponed" element={<PostponedWordsPage />} />
        <Route path="/book/:sectionId" element={<SectionPage />} />
        <Route path="/affixes" element={<AffixesPage />} />
        <Route path="/guides/:guideId" element={<GuidePage />} />
        <Route path="/sentences" element={<KeptSentencesPage />} />
        <Route path="/articles/new" element={<NewArticlePage />} />
        <Route path="/readings/:readingId/edit" element={<EditArticlePage />} />
        <Route path="/readings/:readingId" element={<ReadingPage />} />
        <Route path="/learned" element={<LearnedPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/import" element={<ImportPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

function useNewPageAtTop() {
  const { pathname } = useLocation()
  const isReturning = useNavigationType() === 'POP'
  useLayoutEffect(() => {
    if (!isReturning) window.scrollTo(0, 0)
  }, [pathname, isReturning])
}

function Shell() {
  useNewPageAtTop()
  const { pathname, state } = useLocation()
  const here = navSection(pathname, state)
  return (
    <div className="mx-auto max-w-2xl px-5 pt-[env(safe-area-inset-top)] pb-16">
      <nav aria-label="主要" className="flex gap-6 py-4 text-lg">
        {[
          { to: '/', label: '今天' },
          { to: '/book', label: '全書' },
        ].map(({ to, label }) => (
          <Link
            key={to}
            to={to}
            aria-current={pathname === to ? 'page' : here === to || undefined}
            className={cn('flex h-11 items-center border-b-4', here === to ? 'border-foreground font-bold' : 'border-transparent')}
          >
            {label}
          </Link>
        ))}
      </nav>
      <main className="pt-4">
        <Outlet />
      </main>
    </div>
  )
}

function lastKnownSession() {
  if (localStorage.getItem(signedOutKey)) return false
  return keptSession() || keptSummary() ? true : undefined
}

async function isSignedIn() {
  try {
    await api('/session')
    return true
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return false
    throw error
  }
}
