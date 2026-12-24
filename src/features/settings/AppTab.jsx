import { useEffect, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { useUi } from '../../components/ui.jsx'
import { APP_VERSION, APP_VERSION_LABEL, CONTACT, publicOrigin } from '../../config.js'
import { useTour } from '../tour/Tour.jsx'
import { TOURS } from '../tour/tours.js'
import { Group, Row, Switch } from '../../components/ListGroup.jsx'
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../../lib/install.js'
import { forceCheckUpdate } from '../../lib/pwaUpdate.js'

const lineUrl = (id) => {
  if (/^https?:\/\//i.test(id)) return id
  return id.startsWith('@')
    ? `https://line.me/R/ti/p/${encodeURIComponent(id)}`
    : `https://line.me/ti/p/~${encodeURIComponent(id)}`
}

function LineLogoIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  )
}

export function useAppActions() {
  const ui = useUi()
  const [, force] = useState(0)
  const [installHelp, setInstallHelp] = useState(false)
  const [checking, setChecking] = useState(false)
  useEffect(() => onInstallChange(() => force((n) => n + 1)), [])

  const installed = isStandalone()
  const install = async () => {
    if (canPromptInstall()) {
      const r = await promptInstall()
      if (r === 'accepted') ui.toast('ติดตั้งแล้ว เปิดมีผลจากไอคอนบนหน้าจอได้เลย')
    } else setInstallHelp(true)
  }

  const appUrl = publicOrigin()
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
      await navigator.clipboard.writeText(`มีผล รุ่น ${APP_VERSION_LABEL} · ${appUrl}`)
      ui.toast('คัดลอกรุ่นและลิงก์แล้ว')
    } catch {
      ui.toast(appUrl)
    }
  }

  const checkUpdate = async () => {
    setChecking(true)
    try {
      const r = await forceCheckUpdate()
      if (r === 'offline') ui.toast('ไม่มีสัญญาณเน็ต ไม่สามารถตรวจอัปเดตได้')
      else if (r === 'latest') ui.toast(`เป็นรุ่นล่าสุดแล้ว (${APP_VERSION_LABEL})`)
      else ui.toast('พบรุ่นใหม่ กำลังอัปเดตแอป...')
    } catch {
      ui.toast('ตรวจอัปเดตไม่สำเร็จ ลองใหม่อีกครั้ง')
    } finally {
      setChecking(false)
    }
  }

  const lineContact = CONTACT.line ? { href: lineUrl(CONTACT.line) } : null
  const otherContacts = [
    CONTACT.phone && { key: 'phone', label: 'โทร', sub: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/[^\d+]/g, '')}`, ico: '☎' },
    CONTACT.facebook && { key: 'fb', label: 'Facebook', sub: 'เพจผู้ดูแล', href: CONTACT.facebook, ico: 'f' },
    CONTACT.email && { key: 'mail', label: 'อีเมล', sub: CONTACT.email, href: `mailto:${CONTACT.email}`, ico: '@' },
  ].filter(Boolean)

  return { installed, install, shareApp, copyLink, checkUpdate, checking, lineContact, otherContacts, help: installHelp, closeHelp: () => setInstallHelp(false) }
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

const TOUR_ICON = { welcome: 'today', plots: 'map', stock: 'box', weigh: 'scale', reports: 'chart', community: 'chat', calendar: 'calendar' }
const CONTACT_TINT = { phone: 'green', fb: 'blue', mail: 'gold' }

export default function AppTab({ theme, setTheme, storage }) {
  const { start } = useTour()
  const { installed, install, shareApp, copyLink, checkUpdate, checking, lineContact, otherContacts, help, closeHelp } = useAppActions()
  return (
    <>
      <div className="set-list app-hero">
        <img src="/icons/icon-192.png" alt="" className="app-icon" />
        <span className="set-row-text"><b>มีผล</b><small className="num">สมุดบันทึกสวนบนเว็บ · รุ่น {APP_VERSION_LABEL}</small></span>
      </div>

      <Group title="การแสดงผล">
        <Row icon="moon" tint="ink" title="โหมดมืด" sub={theme === 'dark' ? 'ถนอมสายตาตอนกลางคืน' : 'โหมดสว่าง อ่านชัดกลางแดดในสวน'} label chevron={false}>
          <Switch checked={theme === 'dark'} onChange={(v) => setTheme(v ? 'dark' : 'light')} label="โหมดมืด" />
        </Row>
      </Group>

      <Group title="ดูวิธีใช้งานแต่ละหน้า" footer="แตะหน้าที่อยากรู้ แอปจะพาไปหน้านั้นแล้วชี้ให้ดูทีละขั้น">
        {TOURS.map((t) => <Row key={t.id} icon={TOUR_ICON[t.id] || 'today'} tint="leaf" title={t.label} onClick={() => start(t.id)} />)}
      </Group>

      <Group title="แอป" footer="เปิดผ่าน Safari หรือ Chrome ได้ทันที ใช้ได้แม้ไม่มีเน็ต และตรวจอัปเดตให้อัตโนมัติ">
        {installed
          ? <Row icon="check" tint="green" title="ติดตั้งบนหน้าจอโฮมแล้ว" />
          : <Row icon="plus" tint="green" title="เพิ่มไอคอนลงหน้าจอโฮม" onClick={install} />}
        <Row icon="history" tint="leaf" title={checking ? 'กำลังตรวจอัปเดต...' : 'ตรวจหาอัปเดตเวอร์ชันใหม่'} value={`v${APP_VERSION}`} onClick={checkUpdate} />
        <Row icon="share" tint="gold" title="แชร์แอป" onClick={shareApp} />
        <Row icon="file" tint="brown" title="คัดลอกรุ่นและลิงก์" onClick={copyLink} />
        <Row icon="file" tint="gray" title="นโยบายความเป็นส่วนตัว (PDPA)" to="/privacy" />
      </Group>

      <section className="set-group">
        <h2 className="set-group-h">ติดต่อผู้ดูแล</h2>
        {lineContact && (
          <a className="line-cta-card" href={lineContact.href} target="_blank" rel="noreferrer">
            <span className="line-big-ico" aria-hidden="true"><LineLogoIcon /></span>
            <span className="line-cta-text">
              <b>แอดไลน์ติดต่อผู้ดูแล</b>
              <small>แตะเพื่อเปิด LINE ทักแจ้งปัญหาหรือแนะนำฟีเจอร์</small>
            </span>
            <span className="line-cta-chev" aria-hidden="true"><Icon name="chevron" size={22} /></span>
          </a>
        )}
        {otherContacts.length > 0 && (
          <div className="set-list">
            {otherContacts.map((c) => (
              <Row key={c.key} icon={c.ico} tint={CONTACT_TINT[c.key]} title={c.label} value={c.sub} href={c.href}
                target={c.key === 'phone' || c.key === 'mail' ? undefined : '_blank'} />
            ))}
          </div>
        )}
        {!lineContact && otherContacts.length === 0 && (
          <div className="set-list">
            <Row icon="chat" tint="gray" title="ผู้ดูแลยังไม่ได้ใส่ช่องทางติดต่อ" />
          </div>
        )}
      </section>

      <p className="set-group-f">
        พื้นที่เก็บข้อมูล: {storage?.persisted ? 'ล็อกไว้ ไม่ถูกลบอัตโนมัติ' : 'ยังไม่ล็อก (ติดตั้งแอปลงหน้าจอหลักจะช่วยได้)'}{storage?.usedMb != null && ` · ใช้ไป ${storage.usedMb.toFixed(1)} MB`}
        <br />ภาพดาวเทียม © Esri, Maxar, Earthstar Geographics · อากาศ Open-Meteo · พื้นที่ © OpenStreetMap
      </p>

      <InstallHelp open={help} onClose={closeHelp} />
    </>
  )
}
