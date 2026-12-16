import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
// HashRouter: маршрут живёт после # (/#/p/sql), поэтому статическому хостингу
// (GitHub Pages) не нужно знать о маршрутах — прямые ссылки не дают 404
import { HashRouter } from 'react-router'
import { LanguageProvider, useLanguage } from './language.jsx'
const RussianApp = lazy(() => import('./App.jsx'))
const ArabicApp = lazy(() => import('../src-ar/App.jsx'))
function LocalizedApp() {
  const { lang } = useLanguage()
  const App = lang === 'ar' ? ArabicApp : RussianApp
  return <Suspense fallback={<p role="status">{lang === 'ar' ? 'جارٍ التحميل…' : 'Загрузка…'}</p>}><App /></Suspense>
}
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <LanguageProvider><LocalizedApp /></LanguageProvider>
    </HashRouter>
  </StrictMode>,
)
