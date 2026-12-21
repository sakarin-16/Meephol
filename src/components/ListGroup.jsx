// ชิ้นส่วนรายการแบบจัดกลุ่มและสวิตช์เปิด/ปิด สำหรับหน้าตั้งค่า
import { Link } from 'react-router'
import Icon from './Icon.jsx'

export function Switch({ checked, onChange, label }) {
  return (
    <input type="checkbox" role="switch" className="switch" checked={!!checked} aria-label={label}
      onChange={(e) => onChange(e.target.checked)} />
  )
}

export function Group({ title, footer, children, ...rest }) {
  return (
    <section className="set-group" {...rest}>
      {title && <h2 className="set-group-h">{title}</h2>}
      <div className="set-list">{children}</div>
      {footer && <p className="set-group-f">{footer}</p>}
    </section>
  )
}

const isIconName = (s) => typeof s === 'string' && /^[a-z]+$/.test(s)

/**
 * แถวหนึ่งในกลุ่ม: ไอคอนในช่องสี่เหลี่ยมมน · ชื่อ (+คำอธิบาย) · ค่าด้านขวา · ลูกศร ›
 * to = ไปหน้าในแอป · href = ลิงก์ออกนอกแอป · onClick = ปุ่ม · label = ทั้งแถวเป็นป้ายของสวิตช์ด้านใน
 */
export function Row({ icon, tint = 'green', title, sub, value, to, href, target, onClick, label, danger, chevron, children }) {
  const showChev = chevron ?? !!(to || href || onClick)
  const inner = (
    <>
      {icon != null && (
        <span className={`set-tile t-${tint}`} aria-hidden="true">{isIconName(icon) ? <Icon name={icon} size={19} /> : icon}</span>
      )}
      <span className="set-row-text"><span>{title}</span>{sub && <small>{sub}</small>}</span>
      {value != null && <span className="set-val">{value}</span>}
      {children}
      {showChev && <span className="set-chev"><Icon name="chevron" size={18} /></span>}
    </>
  )
  const cls = `set-row${danger ? ' danger' : ''}`
  if (to) return <Link to={to} className={cls}>{inner}</Link>
  if (href) return <a href={href} className={cls} target={target} rel="noreferrer">{inner}</a>
  if (onClick) return <button type="button" className={cls} onClick={onClick}>{inner}</button>
  if (label) return <label className={cls}>{inner}</label>
  return <div className={cls}>{inner}</div>
}
