import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/app'
import { CrashScreen } from '@/app/crash-screen'
import { OldBrowser } from '@/app/old-browser'
import { listenForInstallPrompt } from '@/lib/home-screen'
import { reloadIntoNewVersion } from '@/lib/new-version'
import { isOldBrowser } from '@/lib/old-browser'
import { listenForProblems } from '@/lib/problems'
import { followScreenTop } from '@/lib/screen-top'
import { applyTextSize } from '@/lib/text-size'
import './index.css'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/service-worker.js').catch(() => undefined)
}

applyTextSize()
followScreenTop()
listenForInstallPrompt()
listenForProblems()
reloadIntoNewVersion()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CrashScreen>
      {isOldBrowser() ? <OldBrowser /> : <App />}
    </CrashScreen>
  </StrictMode>,
)
