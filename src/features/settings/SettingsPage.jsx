import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSearchParams } from 'react-router'
import Icon from '../../components/Icon.jsx'
import { useUi } from '../../components/ui.jsx'
import { db } from '../../db/db.js'
import { insert, update, softDelete, setSetting } from '../../db/repo.js'
import { useActivityTypes, useGarden } from '../../db/hooks.js'
import { useGardenId } from '../../GardenContext.js'
import { applyTheme } from '../../theme.js'
import Sheet from '../../components/Sheet.jsx'
import { Group, Row } from '../../components/ListGroup.jsx'
import { shareOrDownload } from '../../lib/share.js'
import { exportAll, importAll, validateBackup } from '../../lib/backup.js'
import { thaiDate, todayLocal, ymd } from '../../lib/format.js'
import { useAuth } from '../auth/AuthContext.jsx'
import ProfileSheet from '../auth/ProfileSheet.jsx'
import AppTab from './AppTab.jsx'

const ICONS = ['💧', '🌱', '🧴', '✂️', '🌿', '🌼', '🧺', '📝', '🚜', '🪣', '🐝', '🍂', '🔥', '🧪']

export default function SettingsPage() {
  const gardenId = useGardenId()
  const garden = useGarden()
  const types = useActivityTypes()
  const ui = useUi()
  const auth = useAuth()
  const theme = useLiveQuery(async () => (await db.settings.get('theme'))?.value || 'light', [])
  const lastBackup = useLiveQuery(async () => (await db.settings.get('lastBackupAt'))?.value ?? null, [])
  const [storage, setStorage] = useState(null)
  const fileRef = useRef()
  const [typesOpen, setTypesOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') === 'app' ? 'app' : 'garden'

  useEffect(() => {
    ;(async () => {
      const persisted = await navigator.storage?.persisted?.()
      const est = await navigator.storage?.estimate?.()
      setStorage({ persisted, usedMb: est ? est.usage / 1048576 : null })
    })()
  }, [])

  if (!garden || !types) return <section className="page" />

  const setTheme = async (t) => {
    await setSetting('theme', t)
    applyTheme(t)
  }

  const backup = async () => {
    const data = await exportAll()
    const name = `meephon-backup-${todayLocal()}.json`
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const file = new File([blob], name, { type: 'application/json' })
    if ((await shareOrDownload(file, undefined, 'ไฟล์สำรองมีผล')) === 'cancelled') return
    await setSetting('lastBackupAt', Date.now())
    ui.toast('สำรองข้อมูลแล้ว เก็บไฟล์ไว้ในที่ปลอดภัย เช่น LINE Keep หรือ Google Drive')
  }

  const restore = async (file) => {
    let obj
    try {
      obj = JSON.parse(await file.text())
    } catch {
      return ui.toast('อ่านไฟล์ไม่ได้ ไฟล์อาจไม่ใช่ไฟล์สำรอง')
    }
    const v = validateBackup(obj)
    if (!v.ok) return ui.toast(v.error)
    const when = obj.exportedAt ? thaiDate(ymd(new Date(obj.exportedAt))) : 'ไม่ทราบวันที่'
    const ok = await ui.confirm({
      title: 'กู้คืนข้อมูล?',
      text: `ข้อมูลปัจจุบันจะถูกแทนที่ทั้งหมด ด้วยไฟล์สำรองวันที่ ${when} (${obj.tables.activities?.length || 0} งาน, ${obj.tables.plots?.length || 0} แปลง)`,
      ok: 'แทนที่ข้อมูล',
      danger: true,
    })
    if (!ok) return
    try {
      await importAll(obj)
      location.href = '/'
    } catch (e) {
      ui.toast(`กู้คืนไม่สำเร็จ ข้อมูลเดิมยังอยู่ (${e.message})`)
    }
  }

  return (
    <section className="page">
      <h1>ตั้งค่า</h1>
      <div className="seg seg-2" role="tablist" aria-label="หมวดตั้งค่า">
        <button role="tab" aria-selected={tab === 'garden'} className={tab === 'garden' ? 'on' : ''} onClick={() => setSp({}, { replace: true })}>สวนและข้อมูล</button>
        <button role="tab" aria-selected={tab === 'app'} className={tab === 'app' ? 'on' : ''} onClick={() => setSp({ tab: 'app' }, { replace: true })}>แอปและคู่มือ</button>
      </div>

      {tab === 'app' ? (
        <AppTab theme={theme} setTheme={setTheme} storage={storage} />
      ) : (
        <>
          {auth?.cloudEnabled && (
            <Group
              title="บัญชีและคลาวด์"
              footer={auth.user
                ? 'จดงานตอนไม่มีเน็ตได้ตามปกติ แอปจะซิงก์ขึ้นคลาวด์อัตโนมัติเมื่อมีสัญญาณ'
                : 'ตอนนี้ใช้งานแบบทดลอง (เก็บในเครื่อง) สมัครฟรีด้วย Google หรืออีเมลเพื่อสำรองขึ้นคลาวด์และใช้ข้ามเครื่อง'}
            >
              {auth.user ? (
                <>
                  <Row
                    icon={auth.avatarUrl ? <img src={auth.avatarUrl} alt="" className="row-avatar-img" /> : 'check'}
                    tint={auth.avatarUrl ? 'soft' : 'leaf'}
                    title={auth.displayName || auth.user.email}
                    sub={auth.syncing
                      ? 'กำลังซิงก์ข้อมูล...'
                      : auth.syncError
                        ? `ซิงก์ไม่สำเร็จ: ${auth.syncError}`
                        : `ซิงก์ล่าสุด: ${auth.lastSyncAt ? thaiDate(ymd(new Date(auth.lastSyncAt))) : 'พร้อมซิงก์'}`}
                    value="แก้ไข"
                    onClick={() => setProfileOpen(true)}
                  />
                  <Row
                    icon="share"
                    tint="green"
                    title={auth.syncing ? 'กำลังซิงก์...' : 'ซิงก์ข้อมูลตอนนี้'}
                    onClick={async () => {
                      const r = await auth.syncNow()
                      ui.toast(r?.ok ? 'ซิงก์ข้อมูลขึ้นคลาวด์แล้ว' : r?.offline ? 'ไม่มีสัญญาณเน็ต ระบบจะซิงก์ให้เมื่อออนไลน์' : 'ซิงก์ไม่สำเร็จ ลองใหม่อีกครั้ง')
                    }}
                  />
                  <Row
                    icon="undo"
                    tint="gray"
                    title={auth.signingOut ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ'}
                    danger
                    onClick={async () => {
                      if (auth.signingOut) return
                      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
                      const ok = await ui.confirm({
                        title: 'ออกจากระบบ?',
                        text: offline
                          ? 'ตอนนี้ไม่มีสัญญาณเน็ต หากออกจากระบบ ข้อมูลที่ยังไม่ได้ซิงก์จะถูกล้างออกจากเครื่องนี้ แนะนำให้ต่อเน็ตก่อน'
                          : 'ระบบจะซิงก์ข้อมูลล่าสุดขึ้นคลาวด์ให้ก่อน แล้วล้างข้อมูลออกจากเครื่องนี้ (เมื่อกลับเข้าสู่ระบบใหม่ ข้อมูลทั้งหมดจะกลับมาครบ)',
                        ok: 'ออกจากระบบ',
                        danger: offline,
                      })
                      if (!ok) return
                      await auth.signOut()
                      ui.toast('ออกจากระบบและล้างข้อมูลบนเครื่องนี้แล้ว')
                    }}
                  />
                  <Row
                    icon="trash"
                    tint="gray"
                    title="ลบบัญชีและข้อมูลทั้งหมด"
                    sub="ลบถาวรทั้งคลาวด์และในเครื่อง (กู้คืนไม่ได้)"
                    danger
                    onClick={async () => {
                      if (auth.signingOut) return
                      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                        return ui.toast('ต้องเชื่อมต่ออินเทอร์เน็ตก่อนลบบัญชี')
                      }
                      const step1 = await ui.confirm({
                        title: 'ลบบัญชีและข้อมูลทั้งหมด?',
                        text: 'ข้อมูลสวน แปลง สต็อก บิล โพสต์ชุมชน และบัญชีของคุณจะถูกลบถาวรทั้งบนคลาวด์และในเครื่องนี้ หากอยากเก็บไว้แนะนำกด “สำรองข้อมูล” ก่อน',
                        ok: 'ดำเนินการต่อ',
                        danger: true,
                      })
                      if (!step1) return
                      const step2 = await ui.confirm({
                        title: 'ยืนยันลบบัญชีถาวร?',
                        text: 'เมื่อลบแล้วจะไม่สามารถกู้คืนบัญชีหรือข้อมูลเดิมได้อีก',
                        ok: 'ยืนยันลบบัญชี',
                        danger: true,
                      })
                      if (!step2) return
                      try {
                        await auth.deleteAccount()
                        ui.toast('ลบบัญชีและข้อมูลทั้งหมดเรียบร้อยแล้ว')
                      } catch (e) {
                        ui.toast(e?.message || 'ลบบัญชีไม่สำเร็จ ลองใหม่อีกครั้ง')
                      }
                    }}
                  />
                </>
              ) : (
                <Row
                  icon="plus"
                  tint="green"
                  title="สมัครฟรี / เข้าสู่ระบบ"
                  sub="ใช้ Google (Gmail) หรืออีเมล"
                  onClick={auth.openAuth}
                />
              )}
            </Group>
          )}
          <Group title="สวน">
            <Row icon="🌳" tint="soft" title="ชื่อสวน" chevron={false}>
              <input key={gardenId} className="set-input" defaultValue={garden.name} aria-label="ชื่อสวน"
                onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== garden.name && update('gardens', gardenId, { name: e.target.value.trim() })} />
            </Row>
          </Group>
          <Group
            title="สำรองข้อมูล"
            footer={auth?.user
              ? 'ข้อมูลซิงก์ขึ้นคลาวด์อัตโนมัติแล้ว สามารถดาวน์โหลดไฟล์สำรอง JSON เก็บไว้อีกชั้นได้'
              : 'ข้อมูลทั้งหมดอยู่ในเครื่องนี้เท่านั้น ถ้าล้างเบราว์เซอร์หรือเปลี่ยนเครื่อง ต้องใช้ไฟล์สำรองกู้คืน'}
          >
            <Row icon="share" tint="green" title="สำรองข้อมูล" sub={`ล่าสุด: ${lastBackup ? thaiDate(ymd(new Date(lastBackup))) : 'ยังไม่เคย'}`} onClick={backup} />
            <Row icon="undo" tint="gold" title="กู้คืนจากไฟล์" onClick={() => fileRef.current.click()} />
          </Group>
          <Group title="งานในสวน" footer="เปิด “ใช้ปุ๋ย/ยา” ในประเภทงาน เพื่อให้ฟอร์มเปิดช่องตัดสต็อกให้อัตโนมัติ">
            <Row icon="edit" tint="leaf" title="ประเภทงาน" value={`${types.length} อย่าง`} onClick={() => setTypesOpen(true)} />
          </Group>
          {typesOpen && (
            <Sheet title="ประเภทงาน" onClose={() => setTypesOpen(false)}>
              <TypesEditor types={types} gardenId={gardenId} ui={ui} />
            </Sheet>
          )}
          {profileOpen && auth?.user && <ProfileSheet onClose={() => setProfileOpen(false)} />}
        </>
      )}

      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f) }} />
    </section>
  )
}

function TypesEditor({ types, gardenId, ui }) {
  const moveType = async (i, dir) => {
    const a = types[i]
    const b = types[i + dir]
    if (!b) return
    await db.transaction('rw', db.activityTypes, async () => {
      await update('activityTypes', a.id, { order: b.order })
      await update('activityTypes', b.id, { order: a.order })
    })
  }
  const addType = async () => {
    const order = Math.max(...types.map((t) => t.order), 0) + 1
    await insert('activityTypes', { gardenId, name: 'งานใหม่', icon: '📝', usesStock: false, order })
  }
  const removeType = async (t) => {
    const used = await db.activities.where({ gardenId }).filter((a) => !a.deletedAt && a.typeId === t.id).count()
    if (used) return ui.toast(`"${t.name}" มีงานบันทึกไว้ ${used} รายการ ลบไม่ได้`)
    const ok = await ui.confirm({ title: `ลบประเภทงาน "${t.name}"?`, ok: 'ลบ', danger: true })
    if (ok) await softDelete('activityTypes', t.id)
  }

  return (
    <>
      {types.map((t, i) => (
        <div key={t.id} className="type-edit">
          <select className="input icon-sel" value={t.icon} onChange={(e) => update('activityTypes', t.id, { icon: e.target.value })} aria-label="ไอคอน">
            {[...new Set([t.icon, ...ICONS])].map((ic) => <option key={ic} value={ic}>{ic}</option>)}
          </select>
          <input className="input grow" defaultValue={t.name} aria-label="ชื่อประเภทงาน"
            onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== t.name && update('activityTypes', t.id, { name: e.target.value.trim() })} />
          <div className="type-row2">
            <label className="toggle small">
              <input type="checkbox" checked={!!t.usesStock} onChange={(e) => update('activityTypes', t.id, { usesStock: e.target.checked })} />ใช้ปุ๋ย/ยา
            </label>
            <div className="type-actions">
              <button className="icon-btn" onClick={() => moveType(i, -1)} disabled={i === 0} aria-label="เลื่อนขึ้น">▲</button>
              <button className="icon-btn" onClick={() => moveType(i, 1)} disabled={i === types.length - 1} aria-label="เลื่อนลง">▼</button>
              <button className="icon-btn" onClick={() => removeType(t)} aria-label="ลบ"><Icon name="trash" size={18} /></button>
            </div>
          </div>
        </div>
      ))}
      <button className="btn" onClick={addType}><Icon name="plus" size={18} />เพิ่มประเภทงาน</button>
    </>
  )
}
