import { useEffect, useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import { Field, useUi } from '../../components/ui.jsx'
import { PrivacyPolicyContent } from '../legal/PrivacyPolicy.jsx'
import { useAuth } from './AuthContext.jsx'

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96z" />
    </svg>
  )
}

export default function AuthModal() {
  const { authOpen, closeAuth, signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth()
  const ui = useUi()
  const [mode, setMode] = useState('signup') // 'signup' | 'login'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!authOpen) {
      setBusy(false)
      setErr('')
      setNotice('')
      setPassword('')
      setPrivacyOpen(false)
    }
  }, [authOpen])

  if (!authOpen) return null

  const rememberConsent = () => {
    try { localStorage.setItem('pendingPrivacyAcceptedAt', new Date().toISOString()) } catch { /* ignore */ }
  }

  const onGoogle = async () => {
    setErr('')
    setNotice('')
    if (mode === 'signup' && !accepted) {
      setErr('กรุณาติ๊กรับทราบนโยบายความเป็นส่วนตัวก่อนสมัครสมาชิก')
      return
    }
    if (mode === 'signup') rememberConsent()
    setBusy(true)
    try {
      await signInWithGoogle()
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setErr('')
    setNotice('')
    if (mode === 'signup' && !accepted) {
      setErr('กรุณาติ๊กรับทราบนโยบายความเป็นส่วนตัวก่อนสมัครสมาชิก')
      return
    }
    if (!email.trim() || !password) {
      setErr('กรุณากรอกอีเมลและรหัสผ่าน')
      return
    }
    if (mode === 'signup' && password.length < 6) {
      setErr('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }
    setBusy(true)
    try {
      if (mode === 'signup') {
        rememberConsent()
        const data = await signUpWithEmail(email, password, name)
        if (data?.session) {
          ui.toast('สมัครสมาชิกและเชื่อมต่อคลาวด์แล้ว')
          closeAuth()
        } else {
          setNotice('ส่งลิงก์ยืนยันไปที่อีเมลแล้ว กรุณากดยืนยันในกล่องจดหมายแล้วกลับมาเข้าสู่ระบบครับ')
        }
      } else {
        await signInWithEmail(email, password)
        ui.toast('เข้าสู่ระบบแล้ว กำลังซิงก์ข้อมูลสวน...')
        closeAuth()
      }
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Sheet title={mode === 'signup' ? 'สมัครใช้งานฟรี' : 'เข้าสู่ระบบ'} onClose={closeAuth}>
        <p className="small muted">
          สำรองข้อมูลสวนขึ้นคลาวด์อัตโนมัติ ไม่หายแม้เปลี่ยนเครื่อง และใช้งานออฟไลน์ในสวนได้เหมือนเดิม
        </p>

        <div className="seg seg-2" role="tablist" aria-label="เลือกวิธีเข้าสู่ระบบ">
          <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => { setMode('signup'); setErr(''); setNotice('') }}>
            สมัครสมาชิกฟรี
          </button>
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr(''); setNotice('') }}>
            เข้าสู่ระบบ
          </button>
        </div>

        {mode === 'signup' && (
          <div className="consent-box">
            <label className="consent-row">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => { setAccepted(e.target.checked); if (e.target.checked) setErr('') }}
              />
              <span>
                รับทราบ{' '}
                <button type="button" className="consent-link" onClick={() => setPrivacyOpen(true)}>
                  นโยบายความเป็นส่วนตัว (PDPA)
                </button>{' '}
                และยินยอมให้จัดเก็บข้อมูลบัญชีและข้อมูลสวนเพื่อให้บริการแอปมีผล
              </span>
            </label>
          </div>
        )}

        <button type="button" className="btn btn-google btn-block btn-lg" disabled={busy} onClick={onGoogle}>
          <GoogleIcon />
          <span>ดำเนินการต่อด้วย Google (Gmail)</span>
        </button>

        <div className="auth-divider"><span>หรือใช้อีเมล</span></div>

        <form className="stack-12" onSubmit={onSubmit}>
          {mode === 'signup' && (
            <Field label="ชื่อเรียก (ไม่บังคับ)">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น สวนลุงต้อ" autoComplete="name" />
            </Field>
          )}
          <Field label="อีเมล">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" autoComplete="email" required />
          </Field>
          <Field label="รหัสผ่าน" hint={mode === 'signup' ? 'อย่างน้อย 6 ตัวอักษร' : undefined}>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required />
          </Field>

          {err && <p className="err">{err}</p>}
          {notice && <p className="auth-ok">{notice}</p>}

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? 'กำลังดำเนินการ...' : mode === 'signup' ? 'สมัครฟรีและเก็บข้อมูลขึ้นคลาวด์' : 'เข้าสู่ระบบ'}
          </button>
        </form>

        <p className="auth-note small muted">
          ใช้งานฟรี · ข้อมูลเดิมที่คุณจดไว้ในเครื่องจะถูกซิงก์ขึ้นบัญชีให้อัตโนมัติ ·{' '}
          <button type="button" className="consent-link" onClick={() => setPrivacyOpen(true)}>
            นโยบายความเป็นส่วนตัว
          </button>
        </p>
      </Sheet>

      {privacyOpen && (
        <Sheet title="นโยบายความเป็นส่วนตัว" wide onClose={() => setPrivacyOpen(false)}>
          <PrivacyPolicyContent />
        </Sheet>
      )}
    </>
  )
}
