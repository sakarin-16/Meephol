import { useEffect, useState } from 'react'
import { Outlet, Link, useLocation } from 'react-router'
import BottomNav from './components/BottomNav.jsx'
import Icon from './components/Icon.jsx'
import { TourProvider } from './features/tour/Tour.jsx'
import { useAuth } from './features/auth/AuthContext.jsx'
import AuthModal from './features/auth/AuthModal.jsx'
import { applyPendingUpdate, isUpdateReady, onUpdateReady } from './lib/pwaUpdate.js'

export default function App() {
  const { pathname } = useLocation()
  const fullBleed = pathname.startsWith('/plots')
  const auth = useAuth()
  const [updateReady, setUpdateReady] = useState(() => isUpdateReady())
  useEffect(() => onUpdateReady(() => setUpdateReady(true)), [])
  // เลื่อนลงจนหัวข้อใหญ่ของหน้าหายไปใต้แถบบน → แสดงชื่อหน้าเล็ก ๆ กลางแถบบน
  const [head, setHead] = useState({ scrolled: false, past: false, title: '' })
  useEffect(() => {
    let raf = 0
    const check = () => {
      raf = 0
      const h1 = document.querySelector('.app-main h1')
      const bar = document.querySelector('.app-head')?.getBoundingClientRect().bottom ?? 60
      const next = { scrolled: window.scrollY > 4, past: !!h1 && h1.getBoundingClientRect().bottom < bar, title: h1?.textContent || '' }
      setHead((p) => (p.scrolled === next.scrolled && p.past === next.past && p.title === next.title ? p : next))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check) }
    window.addEventListener('scroll', onScroll, { passive: true })
    check()
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [pathname])

  const userInitial = (auth?.displayName || auth?.user?.email || 'U').trim().charAt(0).toUpperCase()

  return (
    <TourProvider>
      <div className={`app ${fullBleed ? 'full-bleed' : ''}`}>
        <header className={`app-head${head.scrolled ? ' scrolled' : ''}${head.past ? ' titled' : ''}`}>
          <div className="head-left">
            <Link to="/" className="brand" aria-label="มีผล หน้าแรก">
              <img className="brand-logo light" src="/brand/logo.png" alt="" />
              <img className="brand-logo dark" src="/brand/logo-dark.png" alt="" />
              <span className="brand-latin" aria-hidden="true"><i>✦</i>MEEPHOL<i>✦</i></span>
            </Link>
            {auth?.cloudEnabled && (
              <Link to="/posts" className={`head-posts-pill ${pathname.startsWith('/posts') ? 'on' : ''}`}>
                <Icon name="chat" size={17} />
                <span>โพสต์</span>
              </Link>
            )}
          </div>
          <span className="head-title" aria-hidden="true">{head.title}</span>
          <div className="head-actions">
            {auth?.cloudEnabled && !auth.loading && (
              auth.user ? (
                <Link to="/settings" className="auth-pill signed" aria-label="บัญชีและสวน">
                  <span className={`sync-dot ${auth.syncing ? 'spin' : ''}`} aria-hidden="true" />
                  {auth.avatarUrl ? <img src={auth.avatarUrl} alt="" className="auth-avatar-img" /> : <span>{userInitial}</span>}
                </Link>
              ) : (
                <button type="button" className="auth-pill" onClick={auth.openAuth}>
                  เข้าสู่ระบบ
                </button>
              )
            )}
            <Link to="/settings?tab=app" className="icon-btn" aria-label="แอปและคู่มือ" data-tour="head-settings"><Icon name="gear" /></Link>
          </div>
        </header>
        {updateReady && (
          <div className="update-banner" role="status" aria-live="polite">
            <span>มีเวอร์ชันใหม่พร้อมใช้งาน (ข้อมูลที่จดไว้ไม่หาย)</span>
            <button type="button" className="btn btn-primary" onClick={applyPendingUpdate}>อัปเดต</button>
          </div>
        )}
        <main className="app-main">
          <Outlet />
        </main>
        <BottomNav />
        <AuthModal />
      </div>
    </TourProvider>
  )
}
