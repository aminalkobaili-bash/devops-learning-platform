import { createContext, useContext, useState, useLayoutEffect } from 'react'
import styles from './language.module.css'
const Locale = createContext('ru')
export const useLanguage = () => useContext(Locale)
export function LanguageProvider({children}) {
  const [lang, setLang] = useState(() => { try { return localStorage.getItem('language') === 'ar' ? 'ar' : 'ru' } catch { return 'ru' } })
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try { localStorage.setItem('language',lang) } catch { /* language still works for this visit */ }
  }, [lang])
  return <Locale.Provider value={{lang,setLang}}>{children}</Locale.Provider>
}
export function LanguageSwitch() {
  const { lang, setLang } = useLanguage()
  function choose(next) {
    if (lang === next) return
    window.dispatchEvent(new Event('language-changing'))
    setLang(next)
  }
  return (
    <div className={styles.switcher} role="group" dir="ltr" aria-label={lang === 'ar' ? 'لغة الموقع' : 'Язык сайта'}>
      <button type="button" lang="ru" aria-pressed={lang === 'ru'} onClick={() => choose('ru')}>
        <span>Русский</span><abbr title="Русский">RU</abbr>
      </button>
      <button type="button" lang="ar" dir="rtl" aria-pressed={lang === 'ar'} onClick={() => choose('ar')}>
        العربية
      </button>
    </div>
  )
}
