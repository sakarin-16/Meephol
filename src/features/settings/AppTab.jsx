import { useEffect, useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import { useUi } from '../../components/ui.jsx'
import { APP_VERSION, CONTACT } from '../../config.js'
import { useTour } from '../tour/Tour.jsx'
import { TOURS } from '../tour/tours.js'
import { Group, Row, Switch } from '../../components/ListGroup.jsx'
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../../lib/install.js'

const lineUrl = (id) => (id.startsWith('@') ? `https://line.me/R/ti/p/${encodeURIComponent(id)}` : `https://line.me/ti/p/~${encodeURIComponent(id)}`)

export function useAppActions() {
  const ui = useUi()
  const [, force] = useState(0)
  const [installHelp, setInstallHelp] = useState(false)
  useEffect(() => onInstallChange(() => force((n) => n + 1)), [])

  const installed = isStandalone()
  const install = async () => {
    if (canPromptInstall()) {
      const r = await promptInstall()
      if (r === 'accepted') ui.toast('ติดตั้งแล้ว เปิดมีผลจากไอคอนบนหน้าจอได้เลย')
    } else setInstallHelp(true)
  }

  const appUrl = window.location.origin
  const shareApp = async () => {
    const data = { title: 'มีผล — สมุดบันทึกสวน', text: 'แอปจดงานสวน ตัดสต็อกปุ๋ยยา คิดต้นทุน และชั่งออกบิล', url: appUrl }
    try {
      if (navigator.share) return await navigator.share(data)
    } catch (e) {
      if (e?.name === 'AbortError') return
    }
    copyLink()
  }
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`มีผล รุ่น ${APP_VERSION} · ${appUrl}`)
      ui.toast('คัดลอกรุ่นและลิงก์แล้ว')
    } catch {
      ui.toast(appUrl)
    }
  }

  const contacts = [
    CONTACT.line && { key: 'line', label: 'แอดไลน์', sub: CONTACT.line, href: lineUrl(CONTACT.line), cls: 'c-line', ico: 'LINE' },
    CONTACT.phone && { key: 'phone', label: 'โทร', sub: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/[^\d+]/g, '')}`, cls: 'c-phone', ico: '☎' },
    CONTACT.facebook && { key: 'fb', label: 'Facebook', sub: 'เพจผู้ดูแล', href: CONTACT.facebook, cls: 'c-fb', ico: 'f' },
    CONTACT.email && { key: 'mail', label: 'อีเมล', sub: CONTACT.email, href: `mailto:${CONTACT.email}`, cls: 'c-mail', ico: '@' },
  ].filter(Boolean)

  return { installed, install, shareApp, copyLink, contacts, help: installHelp, closeHelp: () => setInstallHelp(false) }
}

function InstallHelp({ open, onClose }) {
  if (!open) return null
  return (
    <Sheet title="เพิ่มมีผลลงหน้าจอโฮม" onClose={onClose}>
      {isIOS() ? (
        <ol className="steps">
          <li>เปิดหน้านี้ใน <b>Safari</b></li>
          <li>แตะปุ่ม <b>แชร์</b> (สี่เหลี่ยมมีลูกศรชี้ขึ้น) ที่แถบล่าง</li>
          <li>เลื่อนหา <b>เพิ่มไปยังหน้าจอโฮม</b> แล้วแตะ <b>เพิ่ม</b></li>
        </ol>
      ) : (
        <ol className="steps">
          <li>เปิดหน้านี้ใน <b>Chrome</b></li>
          <li>แตะเมนู <b>⋮</b> มุมขวาบน</li>
          <li>เลือก <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b></li>
        </ol>
      )}
      <p className="small muted">ไอคอนมีผลจะอยู่บนหน้าจอเหมือนแอปทั่วไป เปิดเต็มจอ และใช้ได้แม้ไม่มีเน็ต</p>
    </Sheet>
  )
}

const TOUR_ICON = { welcome: 'today', plots: 'map', stock: 'box', weigh: 'scale', reports: 'chart', calendar: 'calendar' }
const CONTACT_TINT = { line: 'line', phone: 'green', fb: 'blue', mail: 'gold' }

export default function AppTab({ theme, setTheme, storage }) {
  const { start } = useTour()
  const { installed, install, shareApp, copyLink, contacts, help, closeHelp } = useAppActions()
  return (
    <>
      <div className="set-list app-hero">
        <img src="/icons/icon-192.png" alt="" className="app-icon" />
        <span className="set-row-text"><b>มีผล</b><small>สมุดบันทึกสวนบนเว็บ · รุ่น {APP_VERSION}</small></span>
      </div>

      <Group title="การแสดงผล">
        <Row icon="moon" tint="ink" title="โหมดมืด" sub={theme === 'dark' ? 'ถนอมสายตาตอนกลางคืน' : 'โหมดสว่าง อ่านชัดกลางแดดในสวน'} label chevron={false}>
          <Switch checked={theme === 'dark'} onChange={(v) => setTheme(v ? 'dark' : 'light')} label="โหมดมืด" />
        </Row>
      </Group>

      <Group title="ดูวิธีใช้งานแต่ละหน้า" footer="แตะหน้าที่อยากรู้ แอปจะพาไปหน้านั้นแล้วชี้ให้ดูทีละขั้น">
        {TOURS.map((t) => <Row key={t.id} icon={TOUR_ICON[t.id] || 'today'} tint="leaf" title={t.label} onClick={() => start(t.id)} />)}
      </Group>

      <Group title="แอป" footer="เปิดผ่าน Safari หรือ Chrome ได้ทันที ใช้ได้แม้ไม่มีเน็ต และได้รุ่นใหม่อัตโนมัติ">
        {installed
          ? <Row icon="check" tint="green" title="ติดตั้งบนหน้าจอโฮมแล้ว" />
          : <Row icon="plus" tint="green" title="เพิ่มไอคอนลงหน้าจอโฮม" onClick={install} />}
        <Row icon="share" tint="gold" title="แชร์แอป" onClick={shareApp} />
        <Row icon="file" tint="brown" title="คัดลอกรุ่นและลิงก์" value={`v${APP_VERSION}`} onClick={copyLink} />
      </Group>

      <Group title="ติดต่อผู้ดูแล" footer={contacts.length > 0 ? 'ติดปัญหา อยากได้ฟีเจอร์เพิ่ม หรือพบข้อผิดพลาด ทักมาได้เลย' : null}>
        {contacts.length === 0
          ? <Row icon="chat" tint="gray" title="ผู้ดูแลยังไม่ได้ใส่ช่องทางติดต่อ" />
          : contacts.map((c) => (
            <Row key={c.key} icon={c.ico} tint={CONTACT_TINT[c.key]} title={c.label} value={c.sub} href={c.href}
              target={c.key === 'phone' || c.key === 'mail' ? undefined : '_blank'} />
          ))}
      </Group>

      <p className="set-group-f">
        พื้นที่เก็บข้อมูล: {storage?.persisted ? 'ล็อกไว้ ไม่ถูกลบอัตโนมัติ' : 'ยังไม่ล็อก (ติดตั้งแอปลงหน้าจอหลักจะช่วยได้)'}{storage?.usedMb != null && ` · ใช้ไป ${storage.usedMb.toFixed(1)} MB`}
        <br />ภาพดาวเทียม © Esri, Maxar, Earthstar Geographics
      </p>

      <InstallHelp open={help} onClose={closeHelp} />
    </>
  )
}
