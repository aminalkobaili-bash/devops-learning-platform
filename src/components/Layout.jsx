import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import styles from './Layout.module.css'

import { LanguageSwitch, useLanguage } from '../language.jsx'

export default function Layout() {
  const ar = useLanguage().lang === "ar"
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  // При переходе на другую страницу начинать сверху, а не с прокрутки прошлой
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.logo} onClick={() => setOpen(false)}>
            <span className={styles.prompt} aria-hidden="true">&gt;_</span>
            DevOps Learning
          </Link>
          <button type="button" className={styles.menu} aria-controls="site-nav" aria-expanded={open}
            aria-label={ar ? 'القائمة' : 'Меню'} onClick={() => setOpen(!open)}>
            <span aria-hidden="true" />
          </button>
          <nav id="site-nav" className={styles.nav} data-open={open} onClick={() => setOpen(false)} aria-label="Разделы сайта">
            <NavLink to="/" end>{ar ? 'الرئيسية' : 'Главная'}</NavLink>
            <NavLink to="/training">{ar ? 'التدريب' : 'Тренировки'}</NavLink>
            {pathname.startsWith('/learn/') || pathname === '/study-plan'
              ? <Link to="/roadmap" aria-current="location">{ar ? 'مسار Junior DevOps' : 'Маршрут Junior DevOps'}</Link>
              : <NavLink to="/roadmap">{ar ? 'مسار Junior DevOps' : 'Маршрут Junior DevOps'}</NavLink>}
            <NavLink to="/hr-screening">{ar ? 'المقابلة الأولية' : 'HR-скрининг'}</NavLink>
            <NavLink to="/interview">{ar ? 'المقابلة التقنية' : 'Техническое собеседование'}</NavLink>
          </nav>
          <LanguageSwitch />
        </div>
      </header>
      <main lang="ru" dir="ltr" className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
