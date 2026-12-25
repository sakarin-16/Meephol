import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db.js'
import { onDbWrite } from '../../db/repo.js'
import { supabase, isCloudEnabled } from '../../lib/supabase.js'
import { hasStaleSyncedData, invalidateSync, resetLocalDataForGuest, syncWithCloud } from '../../lib/sync.js'
import { checkIsAdmin } from '../../lib/community.js'
import { identifyUser, resetAnalytics, trackEvent } from '../../lib/analytics.js'

const AuthContext = createContext(null)

function friendlyAuthError(err) {
  const msg = String(err?.message || err || '')
  if (/invalid login credentials/i.test(msg)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
  if (/already registered|already been registered/i.test(msg)) return 'อีเมลนี้สมัครสมาชิกไว้แล้ว ลองสลับไปแท็บ “เข้าสู่ระบบ” ได้เลย'
  if (/password.*6|at least 6/i.test(msg)) return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'
  if (/invalid.*email|unable to validate email/i.test(msg)) return 'รูปแบบอีเมลไม่ถูกต้อง'
  if (/email not confirmed/i.test(msg)) return 'กรุณายืนยันอีเมลในกล่องจดหมายก่อนเข้าสู่ระบบ'
  if (/provider is not enabled|unsupported provider/i.test(msg)) {
    return 'ยังไม่ได้เปิดใช้งาน Google Login ใน Supabase (ต้องเปิด Google Provider ในหน้าแดชบอร์ดก่อน หรือใช้อีเมลสมัครได้เลยตอนนี้)'
  }
  if (/rate limit|too many/i.test(msg)) return 'ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่'
  return msg || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง'
}

export function AuthProvider({ children, onGardenSwitch }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(isCloudEnabled)
  const [syncing, setSyncing] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [syncError, setSyncError] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const lastSyncAt = useLiveQuery(async () => (await db.settings.get('lastSyncAt'))?.value ?? null, [])
  const userRef = useRef(null)
  userRef.current = user
  const switchRef = useRef(onGardenSwitch)
  switchRef.current = onGardenSwitch
  const signingOutRef = useRef(false)
  const syncingRef = useRef(false)
  const pendingResyncRef = useRef(false)
  const writeTimerRef = useRef(null)

  const runSync = useCallback(async (u = userRef.current) => {
    if (!supabase || !u || signingOutRef.current) return { ok: false, skipped: true }
    if (syncingRef.current) {
      pendingResyncRef.current = true
      return { ok: false, queued: true }
    }
    syncingRef.current = true
    pendingResyncRef.current = false
    setSyncing(true)
    setSyncError(null)
    try {
      const res = await syncWithCloud(u, {
        onGardenSwitch: (id) => { if (!signingOutRef.current) switchRef.current?.(id) },
      })
      if (res?.cancelled || signingOutRef.current) return res
      if (res?.switchedGardenId) switchRef.current?.(res.switchedGardenId)
      return res
    } catch (e) {
      setSyncError(e?.message || 'ซิงก์ไม่สำเร็จ')
      return { ok: false, error: e }
    } finally {
      syncingRef.current = false
      setSyncing(false)
      if (pendingResyncRef.current && userRef.current && !signingOutRef.current && navigator.onLine !== false) {
        pendingResyncRef.current = false
        setTimeout(() => {
          if (userRef.current && !signingOutRef.current) runSync(userRef.current)
        }, 150)
      }
    }
  }, [])

  const cleanupStaleLocalData = useCallback(async ({ force = false } = {}) => {
    if (signingOutRef.current || userRef.current) return
    if (!force && !(await hasStaleSyncedData())) return
    if (signingOutRef.current || userRef.current) return
    const freshGardenId = await resetLocalDataForGuest()
    if (!userRef.current) switchRef.current?.(freshGardenId)
  }, [])

  const loadProfile = useCallback(async (u) => {
    if (!supabase || !u) return null
    const { data } = await supabase
      .from('profiles')
      .select('display_name, avatar_url')
      .eq('id', u.id)
      .maybeSingle()
    return data || null
  }, [])

  // ฟังสถานะล็อกอินจาก Supabase Auth
  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    let mounted = true
    const hydrateUser = (u) => {
      if (!u) {
        setIsAdmin(false)
        setProfile(null)
        return
      }
      const uid = u.id
      checkIsAdmin(uid)
        .then((ok) => { if (mounted && userRef.current?.id === uid) setIsAdmin(ok) })
        .catch(() => {})
      loadProfile(u)
        .then((p) => { if (mounted && userRef.current?.id === uid) setProfile(p) })
        .catch(() => {})
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      const u = data?.session?.user ?? null
      userRef.current = u
      setUser(u)
      setLoading(false)
      hydrateUser(u)
      if (u) {
        identifyUser(u.id)
        runSync(u)
      } else if (!error) {
        // ไม่มี session ค้าง (เช่น ออกจากระบบจากรุ่นเก่า หรือออกจากอีกแท็บ)
        // ถ้ายังมีแคชข้อมูลที่เคยซิงก์กับบัญชีค้างอยู่ในเครื่อง ให้ล้างออกเป็นสวนทดลองว่างทันที
        cleanupStaleLocalData()
      }
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const prevUser = userRef.current
      const u = session?.user ?? null
      userRef.current = u
      setUser(u)
      setLoading(false)
      hydrateUser(u)
      if (u && event === 'SIGNED_IN') {
        setAuthOpen(false)
        identifyUser(u.id)
        trackEvent('auth_signed_in')
        if (!signingOutRef.current) runSync(u)
      } else if (event === 'SIGNED_OUT' && !signingOutRef.current) {
        resetAnalytics()
        cleanupStaleLocalData({ force: Boolean(prevUser) })
      }
    })
    return () => {
      mounted = false
      sub?.subscription?.unsubscribe?.()
    }
  }, [runSync, loadProfile, cleanupStaleLocalData])

  // ซิงก์อัตโนมัติแบบหน่วง 2 วินาทีหลังแก้ไขข้อมูล และเมื่อกลับมาออนไลน์
  useEffect(() => {
    if (!supabase) return
    const unsubWrite = onDbWrite(() => {
      if (!userRef.current || signingOutRef.current || navigator.onLine === false) return
      if (syncingRef.current) {
        pendingResyncRef.current = true
        return
      }
      clearTimeout(writeTimerRef.current)
      writeTimerRef.current = setTimeout(() => {
        if (userRef.current && !signingOutRef.current) runSync(userRef.current)
      }, 2000)
    })
    const onOnline = () => { if (userRef.current && !signingOutRef.current) runSync(userRef.current) }
    window.addEventListener('online', onOnline)
    return () => {
      clearTimeout(writeTimerRef.current)
      writeTimerRef.current = null
      unsubWrite()
      window.removeEventListener('online', onOnline)
    }
  }, [runSync])

  const signInWithGoogle = async () => {
    if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อ Supabase')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) throw new Error(friendlyAuthError(error))
  }

  const signInWithEmail = async (email, password) => {
    if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อ Supabase')
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(friendlyAuthError(error))
    return data
  }

  const signUpWithEmail = async (email, password, name) => {
    if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อ Supabase')
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: name?.trim() ? { full_name: name.trim() } : undefined,
        emailRedirectTo: window.location.origin,
      },
    })
    if (error) throw new Error(friendlyAuthError(error))
    return data
  }

  const updateProfile = async ({ displayName, avatarUrl }) => {
    if (!supabase || !userRef.current) throw new Error('กรุณาเข้าสู่ระบบก่อน')
    const uid = userRef.current.id
    const cleanName = (displayName || '').trim()
    if (!cleanName) throw new Error('กรุณาใส่ชื่อที่แสดง')
    const cleanAvatar = avatarUrl || null

    const nowIso = new Date().toISOString()
    const { error } = await supabase.from('profiles').upsert({
      id: uid,
      display_name: cleanName,
      avatar_url: cleanAvatar,
      customized_at: nowIso,
      updated_at: nowIso,
    }, { onConflict: 'id' })
    if (error) throw error

    // อัปเดตชื่อและรูปบนโพสต์กับคอมเมนต์เดิมของผู้ใช้นี้ทันที
    await Promise.all([
      supabase.from('community_posts')
        .update({ author_name: cleanName, author_avatar: cleanAvatar })
        .eq('author_id', uid),
      supabase.from('community_comments')
        .update({ author_name: cleanName, author_avatar: cleanAvatar })
        .eq('author_id', uid),
    ])

    setProfile({ display_name: cleanName, avatar_url: cleanAvatar })
  }

  const signOut = async ({ force = false } = {}) => {
    if (!supabase || signingOutRef.current) return { ok: false, skipped: true }
    signingOutRef.current = true
    setSigningOut(true)
    clearTimeout(writeTimerRef.current)
    writeTimerRef.current = null
    const closingUser = userRef.current
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    try {
      // ซิงก์ข้อมูลล่าสุดขึ้นคลาวด์ก่อนออกจากระบบ (ถ้าออนไลน์และไม่ได้บังคับออก) เพื่อไม่ให้ข้อมูลหาย
      if (closingUser && !offline && !force) {
        setSyncing(true)
        try {
          const needFresh = syncingRef.current || pendingResyncRef.current
          pendingResyncRef.current = false
          const res = await syncWithCloud(closingUser, { waitForFresh: needFresh })
          if (res?.error) throw res.error
        } catch (e) {
          setSyncError(e?.message || 'ซิงก์ก่อนออกจากระบบไม่สำเร็จ')
          return { ok: false, syncFailed: true, error: e }
        } finally {
          setSyncing(false)
        }
      }
      // ตัดขาด sync ที่อาจค้างอยู่ทันที เพื่อกันไม่ให้เขียนข้อมูลเก่ากลับลงเครื่องหลังล้างข้อมูล
      userRef.current = null
      pendingResyncRef.current = false
      clearTimeout(writeTimerRef.current)
      writeTimerRef.current = null
      invalidateSync()
      try {
        if (offline) {
          await supabase.auth.signOut({ scope: 'local' })
        } else {
          const { error } = await supabase.auth.signOut()
          if (error) await supabase.auth.signOut({ scope: 'local' })
        }
      } catch {
        try { await supabase.auth.signOut({ scope: 'local' }) } catch { /* ignore */ }
      }
      setUser(null)
      setProfile(null)
      setIsAdmin(false)
      setSyncError(null)
      // ล้างข้อมูลในเครื่องและสร้างสวนทดลองว่างใหม่ทันที (กันข้อมูลค้างและกันปนข้ามบัญชี)
      trackEvent('auth_signed_out')
      resetAnalytics()
      const freshGardenId = await resetLocalDataForGuest()
      switchRef.current?.(freshGardenId)
      return { ok: true }
    } finally {
      signingOutRef.current = false
      setSigningOut(false)
    }
  }

  const deleteAccount = async () => {
    if (!supabase || !userRef.current || signingOutRef.current) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('ต้องเชื่อมต่ออินเทอร์เน็ตเพื่อลบบัญชีและข้อมูลบนคลาวด์')
    }
    signingOutRef.current = true
    setSigningOut(true)
    clearTimeout(writeTimerRef.current)
    writeTimerRef.current = null
    invalidateSync()
    try {
      const { error } = await supabase.rpc('delete_my_account')
      if (error) throw new Error(error.message || 'ลบบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
      userRef.current = null
      try {
        const { error: outErr } = await supabase.auth.signOut()
        if (outErr) await supabase.auth.signOut({ scope: 'local' })
      } catch {
        try { await supabase.auth.signOut({ scope: 'local' }) } catch { /* ignore */ }
      }
      setUser(null)
      setProfile(null)
      setIsAdmin(false)
      setSyncError(null)
      trackEvent('account_deleted')
      resetAnalytics()
      const freshGardenId = await resetLocalDataForGuest()
      switchRef.current?.(freshGardenId)
    } finally {
      signingOutRef.current = false
      setSigningOut(false)
    }
  }

  const displayName = profile?.display_name?.trim()
    || user?.user_metadata?.full_name?.trim()
    || user?.user_metadata?.name?.trim()
    || user?.email?.split('@')[0]
    || ''
  const avatarUrl = profile ? (profile.avatar_url || null) : (user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null)

  const value = {
    user,
    profile,
    displayName,
    avatarUrl,
    isAdmin,
    loading,
    syncing,
    signingOut,
    lastSyncAt,
    syncError,
    cloudEnabled: isCloudEnabled,
    authOpen,
    openAuth: () => setAuthOpen(true),
    closeAuth: () => setAuthOpen(false),
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    updateProfile,
    signOut,
    deleteAccount,
    syncNow: () => runSync(userRef.current),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
