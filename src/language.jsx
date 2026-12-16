import { createContext, useContext, useState, useLayoutEffect } from 'react'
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
  const {lang,setLang} = useLanguage()
  return <select aria-label="Язык / اللغة" dir="auto" value={lang} onChange={e=>{ window.dispatchEvent(new Event("language-changing")); setLang(e.target.value) }}>
    <option value="ru" lang="ru">Русский</option><option value="ar" lang="ar">العربية</option>
  </select>
}
