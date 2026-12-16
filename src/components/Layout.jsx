import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import styles from './Layout.module.css'

export default function Layout() {
  const { pathname } = useLocation()

  // При переходе на другую страницу начинать сверху, а не с прокрутки прошлой
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.logo}>
            <span className={styles.prompt} aria-hidden="true">&gt;_</span>
            DevOps Learning
          </Link>
          <nav className={styles.nav} aria-label="Разделы сайта">
            <NavLink to="/" end>Главная</NavLink>
            <NavLink to="/training">Тренировки</NavLink>
            {pathname.startsWith('/learn/') || pathname === '/study-plan'
              ? <Link to="/roadmap" aria-current="location">Маршрут Junior DevOps</Link>
              : <NavLink to="/roadmap">Маршрут Junior DevOps</NavLink>}
            <NavLink to="/hr-screening">HR-скрининг</NavLink>
            <NavLink to="/interview">Техническое собеседование</NavLink>
          </nav>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
