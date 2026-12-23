import { NavLink } from 'react-router'
import Icon from './Icon.jsx'
import { useAuth } from '../features/auth/AuthContext.jsx'

const TABS = [
  ['/', 'today', 'วันนี้'],
  ['/plots', 'map', 'แปลง'],
  ['/stock', 'box', 'สต็อก'],
  ['/reports', 'chart', 'รายงาน'],
  ['/weigh', 'scale', 'ชั่ง'],
]

export default function BottomNav() {
  const auth = useAuth()
  const initial = (auth?.displayName || auth?.user?.email || 'U').trim().charAt(0).toUpperCase()
  return (
    <nav className="bottom-nav" aria-label="เมนูหลัก" data-tour="nav">
      {TABS.map(([to, icon, label]) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
          <Icon name={icon} />
          <span>{label}</span>
        </NavLink>
      ))}
      {/* จอคอม: เมนูด้านซ้ายมีชุมชน ตั้งค่า และบัญชีด้วย */}
      {auth?.cloudEnabled && (
        <NavLink to="/posts" className={({ isActive }) => `desk-only ${isActive ? 'on' : ''}`}>
          <Icon name="chat" />
          <span>โพสต์ชุมชน</span>
        </NavLink>
      )}
      <NavLink to="/settings" className={({ isActive }) => `desk-only ${isActive ? 'on' : ''}`} data-tour="head-settings">
        <Icon name="gear" />
        <span>ตั้งค่า</span>
      </NavLink>
      {auth?.cloudEnabled && !auth.loading && (
        auth.user ? (
          <NavLink to="/settings" className="desk-only nav-profile-btn">
            {auth.avatarUrl ? (
              <img src={auth.avatarUrl} alt="" className="nav-profile-avatar" />
            ) : (
              <span className="nav-profile-initial" aria-hidden="true">{initial}</span>
            )}
            <span className="nav-profile-meta">
              <b>{auth.displayName || auth.user.email}</b>
              <small>
                <span className={`sync-dot ${auth.syncing ? 'spin' : ''}`} aria-hidden="true" />
                {auth.syncing ? 'กำลังซิงก์...' : 'เชื่อมต่อคลาวด์'}
              </small>
            </span>
          </NavLink>
        ) : (
          <button type="button" className="desk-only nav-auth-btn" onClick={auth.openAuth}>
            <Icon name="check" size={18} />
            <span>สมัครฟรี / เข้าสู่ระบบ</span>
          </button>
        )
      )}
    </nav>
  )
}
