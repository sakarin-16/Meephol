import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, isCloudEnabled } from '../../lib/supabase.js'
import { buildLivePayload, generateRoomCode, liveChannelName, normalizeRoomCode } from '../../lib/liveWeigh.js'
import { uuid } from '../../lib/uuid.js'

/**
 * ฝั่งเครื่องชั่ง (Host): เปิดห้องแชร์และส่งค่าน้ำหนักแบบเรียลไทม์ผ่าน Supabase Realtime Broadcast + Presence
 */
export function useLiveHost(session, display, lastAdded) {
  const [roomCode, setRoomCode] = useState(null)
  const [status, setStatus] = useState('idle') // 'idle' | 'connecting' | 'live' | 'error'
  const [viewers, setViewers] = useState(0)
  const channelRef = useRef(null)
  const latestRef = useRef({ session, display, lastAdded })
  latestRef.current = { session, display, lastAdded }

  const sendState = useCallback((ch = channelRef.current) => {
    if (!ch) return
    const { session: s, display: d, lastAdded: la } = latestRef.current
    const payload = buildLivePayload(s, d, la)
    if (!payload) return
    ch.send({ type: 'broadcast', event: 'state', payload })
  }, [])

  const stopLive = useCallback(() => {
    if (channelRef.current && supabase) {
      supabase.removeChannel(channelRef.current)
    }
    channelRef.current = null
    setRoomCode(null)
    setStatus('idle')
    setViewers(0)
  }, [])

  const startLive = useCallback(() => {
    if (!supabase) return null
    if (roomCode && channelRef.current) return roomCode
    const code = generateRoomCode()
    setRoomCode(code)
    setStatus('connecting')

    const ch = supabase.channel(liveChannelName(code), {
      config: { broadcast: { self: false }, presence: { key: 'host' } },
    })

    ch.on('broadcast', { event: 'request_sync' }, () => {
      if (channelRef.current !== ch) return
      sendState(ch)
    })

    ch.on('presence', { event: 'sync' }, () => {
      if (channelRef.current !== ch) return
      const state = ch.presenceState() || {}
      const count = Object.keys(state).filter((k) => k !== 'host').length
      setViewers(count)
    })

    ch.subscribe(async (st) => {
      if (channelRef.current !== ch) return
      if (st === 'SUBSCRIBED') {
        await ch.track({ role: 'host', joinedAt: Date.now() })
        if (channelRef.current !== ch) return
        setStatus('live')
        sendState(ch)
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        setStatus('error')
      }
    })

    channelRef.current = ch
    return code
  }, [roomCode, sendState])

  // ส่งข้อมูลทุกครั้งที่เลขหน้าชั่ง เกรด เข่ง หรือรายการตะกร้าเปลี่ยน
  useEffect(() => {
    if (status === 'live') sendState()
  }, [status, session, display, lastAdded, sendState])

  // ปิด channel เมื่อออกจากหน้าชั่ง
  useEffect(() => () => {
    if (channelRef.current && supabase) supabase.removeChannel(channelRef.current)
  }, [])

  return {
    cloudEnabled: isCloudEnabled,
    roomCode,
    status,
    viewers,
    startLive,
    stopLive,
  }
}

/**
 * ฝั่งคู่ค้า / ผู้ซื้อ (Viewer): เปิดดูน้ำหนักสดจากรหัสห้อง 6 หลัก โดยไม่ต้องสมัครสมาชิก
 */
export function useLiveViewer(rawCode) {
  const code = normalizeRoomCode(rawCode)
  const [status, setStatus] = useState(code ? 'connecting' : 'idle') // 'idle' | 'connecting' | 'waiting' | 'live' | 'error'
  const [payload, setPayload] = useState(null)
  const [hostOnline, setHostOnline] = useState(false)

  useEffect(() => {
    setPayload(null)
    setHostOnline(false)
    if (!supabase || !code) {
      setStatus(code ? 'error' : 'idle')
      return
    }
    let active = true
    setStatus('connecting')
    const viewerKey = `v-${uuid().slice(0, 8)}`
    const ch = supabase.channel(liveChannelName(code), {
      config: { broadcast: { self: false }, presence: { key: viewerKey } },
    })

    ch.on('broadcast', { event: 'state' }, ({ payload: next }) => {
      if (!active || !next) return
      setPayload(next)
      setStatus('live')
    })

    ch.on('presence', { event: 'sync' }, () => {
      if (!active) return
      const state = ch.presenceState() || {}
      const hasHost = Boolean(state.host?.length)
      setHostOnline(hasHost)
      if (hasHost) {
        ch.send({ type: 'broadcast', event: 'request_sync', payload: { at: Date.now() } })
      }
    })

    ch.subscribe(async (st) => {
      if (!active) return
      if (st === 'SUBSCRIBED') {
        await ch.track({ role: 'viewer', joinedAt: Date.now() })
        if (!active) return
        setStatus((prev) => (prev === 'live' ? 'live' : 'waiting'))
        ch.send({ type: 'broadcast', event: 'request_sync', payload: { at: Date.now() } })
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        setStatus('error')
      }
    })

    return () => {
      active = false
      supabase.removeChannel(ch)
    }
  }, [code])

  return {
    cloudEnabled: isCloudEnabled,
    code,
    status,
    payload,
    hostOnline,
  }
}
