import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { QueryCache, QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { useMainCopies } from './main-copies'
import { MainNav } from './main-nav'
import { QueryState } from '@/components/query-state'
import { LoginPage } from '@/features/auth/login-page'
import { useDeletionOnLaterDay } from '@/features/book/article-deletion'
import { keptSession } from '@/features/study/kept-session'
import { StudyPage } from '@/features/study/study-page'
import { TodayPage } from '@/features/today/today-page'
import { api, ApiError, signedOutEvent } from '@/lib/api'
import { forgetKept } from '@/lib/kept-today'
import { sendWaiting } from '@/lib/outbox'
import { recordProblem } from '@/lib/problems'
import { keptSummary } from '@/lib/summary'
import { useVisitedPages } from '@/lib/use-way-back'
import { LaterPage, LaterPages } from './later-page'
import { LookupLayer } from './lookup-layer'
import { useAppSavedWhenIdle } from './save-app'
import { useHeadingOnArrival, useNamedPages } from './use-arrival'

const signedOutKey = 'signed-out'
const keptInMemoryMs = 24 * 60 * 60_000

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            if (!(error instanceof ApiError)) recordProblem('資料讀不出來', error)
          },
        }),
        defaultOptions: { queries: { gcTime: keptInMemoryMs, retry: (count, error) => !(error instanceof ApiError && error.status > 0) && count < 2 }, mutations: { networkMode: 'always' } },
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
  useDeletionOnLaterDay(session.data === true)
  useAppSavedWhenIdle()
  useNamedPages(session.data === true)
  const hasShownPage = useRef(false)

  useEffect(() => {
    if (session.data) hasShownPage.current = true
  }, [session.data])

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
      <main className="mx-auto max-w-2xl px-5 pb-10">
        <h1 className="sr-only">字彙</h1>
        <QueryState query={session} fieldClass="-mx-5 min-h-80 pt-[max(2.5rem,env(safe-area-inset-top))] sm:mx-0 sm:mt-6">{() => null}</QueryState>
      </main>
    )
  }
  if (!session.data) return <LoginPage onSignedIn={signedIn} />
  return (
    <LaterPages>
      <Routes>
        <Route path="/study" element={<StudyPage />} />
        <Route path="/exam" element={<LaterPage name="ExamPage" />} />
        <Route path="/practice/related" element={<LaterPage name="RelatedTermsPage" />} />
        <Route path="/practice/beyond" element={<LaterPage name="BeyondWordsPage" />} />
        <Route path="/practice/affixes" element={<LaterPage name="AffixPracticePage" />} />
        <Route path="/practice/saved" element={<LaterPage name="SavedWordsPage" />} />
        <Route path="/practice/listening" element={<LaterPage name="ListeningPracticePage" />} />
        <Route path="/practice/mixed-uses" element={<LaterPage name="MixedUsesPage" />} />
        <Route path="/practice/missed-uses" element={<LaterPage name="MissedUsesPage" />} />
        <Route path="/practice/exam" element={<LaterPage name="ExamPracticePage" />} />
        <Route path="/practice/:words" element={<LaterPage name="PracticePage" />} />
        <Route path="/listen/:words" element={<LaterPage name="ListenPage" />} />
        <Route path="/book/:sectionId/practice" element={<LaterPage name="SectionPracticePage" />} />
        <Route path="/book/:sectionId/related/practice" element={<LaterPage name="SectionRelatedTermsPage" />} />
        <Route path="/book/:sectionId/listen" element={<LaterPage name="SectionListenPage" />} />
        <Route path="/pages/:page/practice" element={<LaterPage name="BookPagePracticePage" />} />
        <Route path="/pages/:page/listen" element={<LaterPage name="BookPageListenPage" />} />
        <Route path="/readings/:readingId/practice" element={<LaterPage name="ReadingPracticePage" />} />
        <Route path="/readings/:readingId/listening" element={<LaterPage name="ListeningPage" />} />
        <Route path="/readings/:readingId/gaps" element={<LaterPage name="GapsPage" />} />
        <Route path="/readings/:readingId/questions" element={<LaterPage name="QuestionsPage" />} />
        <Route path="/readings/:readingId/cloze" element={<LaterPage name="ClozePage" />} />
        <Route element={<Shell hasShownPage={hasShownPage} />}>
          <Route path="/" element={<TodayPage onSignedOut={() => window.dispatchEvent(new Event(signedOutEvent))} />} />
          <Route path="/book" element={<LaterPage name="BookPage" />} />
          <Route path="/book/:sectionId" element={<LaterPage name="SectionPage" />} />
          <Route path="/affixes" element={<LaterPage name="AffixesPage" />} />
          <Route path="/learned" element={<LaterPage name="LearnedPage" />} />
          <Route path="/calendar" element={<LaterPage name="CalendarPage" />} />
          <Route path="/readings/:readingId" element={<LaterPage name="ReadingPage" />} />
          <Route path="/guides/:guideId" element={<LaterPage name="GuidePage" />} />
          <Route path="/sentences" element={<LaterPage name="KeptSentencesPage" />} />
          <Route path="/articles/new" element={<LaterPage name="NewArticlePage" />} />
          <Route path="/readings/:readingId/edit" element={<LaterPage name="EditArticlePage" />} />
          <Route path="/import" element={<LaterPage name="ImportPage" />} />
          <Route element={<NarrowColumn />}>
            <Route path="/book/known" element={<LaterPage name="KnownWordsPage" />} />
            <Route path="/book/postponed" element={<LaterPage name="PostponedWordsPage" />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </LaterPages>
  )
}

function useNewPageAtTop() {
  const { pathname } = useLocation()
  const isReturning = useNavigationType() === 'POP'
  const shown = useRef(isReturning ? pathname : null)
  useLayoutEffect(() => {
    if (shown.current !== pathname && !isReturning) window.scrollTo(0, 0)
    shown.current = pathname
  }, [pathname, isReturning])
}

function Shell({ hasShownPage }: { hasShownPage: RefObject<boolean> }) {
  const page = useRef<HTMLElement>(null)
  useMainCopies()
  useNewPageAtTop()
  useHeadingOnArrival(page, hasShownPage)
  return (
    <div className="mx-auto max-w-2xl px-5 pt-[env(safe-area-inset-top)] pb-[calc(var(--bottom-nav)+4rem)] [--bottom-nav:calc(4rem+env(safe-area-inset-bottom))] sm:[--bottom-nav:0rem] lg:grid lg:max-w-[84rem] lg:grid-cols-[6.5rem_minmax(0,1fr)] lg:items-start lg:gap-x-10 lg:px-8 xl:gap-x-14">
      <MainNav />
      <main ref={page} className="pt-6 sm:pt-4 lg:pt-8">
        <LaterPages>
          <Outlet />
        </LaterPages>
      </main>
    </div>
  )
}

function NarrowColumn() {
  return (
    <div className="lg:max-w-[39.5rem]">
      <Outlet />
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
