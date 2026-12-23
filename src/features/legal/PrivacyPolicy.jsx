import { useNavigate } from 'react-router'
import Icon from '../../components/Icon.jsx'
import { CONTACT } from '../../config.js'

const EFFECTIVE_DATE = '23 ธันวาคม 2569'

export function PrivacyPolicyContent() {
  return (
    <div className="legal-doc">
      <p className="muted small">มีผลบังคับใช้ตั้งแต่วันที่ {EFFECTIVE_DATE} · แอปพลิเคชัน มีผล (MeePhol)</p>

      <section className="legal-sec">
        <h3>1. ข้อมูลที่เราเก็บรวบรวม</h3>
        <ul>
          <li><b>ข้อมูลบัญชีผู้ใช้:</b> อีเมล, ชื่อที่แสดง และรูปโปรไฟล์ (กรณีเข้าสู่ระบบด้วย Google หรืออีเมล) — <b>ไม่ได้เก็บ</b> เบอร์โทรศัพท์ เลขบัตรประชาชน ที่อยู่ หรือข้อมูลทางการเงิน</li>
          <li><b>ข้อมูลสวนที่ท่านบันทึกเอง:</b> ชื่อสวน, ขอบแปลงและพิกัดแปลงที่ท่านวาดบนแผนที่, งานประจำวัน, สต็อกปุ๋ย/ยา, รูปภาพที่แนบในงาน/สินค้า, บิลชั่งผลผลิต และค่าตั้งค่าแอป</li>
          <li><b>ข้อมูลในชุมชนชาวสวน:</b> ชื่อที่แสดง, รูปโปรไฟล์, โพสต์, รูปภาพ, คอมเมนต์ และการกดถูกใจ (เก็บเฉพาะเมื่อท่านเลือกเผยแพร่ในชุมชนเอง)</li>
        </ul>
      </section>

      <section className="legal-sec">
        <h3>2. วัตถุประสงค์การใช้ข้อมูล</h3>
        <ul>
          <li>ให้บริการสมุดบันทึกสวน คิดต้นทุน สต็อก ออกบิล และซิงก์ข้อมูลข้ามอุปกรณ์ของท่าน</li>
          <li>แสดงผลโพสต์และคอมเมนต์ในชุมชนชาวสวนตามที่ท่านเผยแพร่</li>
          <li><b>เราไม่นำข้อมูลของท่านไปขาย ไม่แบ่งปันให้บริษัทโฆษณา และไม่ส่งสแปม</b></li>
        </ul>
      </section>

      <section className="legal-sec">
        <h3>3. การจัดเก็บและความปลอดภัย</h3>
        <ul>
          <li><b>ในเครื่องของท่าน:</b> จัดเก็บใน IndexedDB เพื่อให้ใช้งานออฟไลน์ในสวนได้ 100%</li>
          <li><b>บนคลาวด์:</b> เมื่อท่านเข้าสู่ระบบ ข้อมูลจะส่งผ่านการเข้ารหัส HTTPS ไปยังฐานข้อมูล Supabase (ภูมิภาคสิงคโปร์) และป้องกันด้วยสิทธิ์ระดับแถว (Row Level Security) ให้เข้าถึงข้อมูลสวนได้เฉพาะเจ้าของบัญชีเท่านั้น</li>
          <li>การชั่งสด 2 จอส่งข้อมูลแบบเรียลไทม์ชั่วคราวเท่านั้น ไม่ได้บันทึกลงฐานข้อมูล</li>
        </ul>
      </section>

      <section className="legal-sec">
        <h3>4. สิทธิของเจ้าของข้อมูลตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)</h3>
        <ul>
          <li><b>เข้าถึงและส่งออกข้อมูล:</b> สำรองข้อมูลสวนทั้งหมดเป็นไฟล์ JSON หรือส่งออกรายงานเป็น CSV ได้ตลอดเวลา</li>
          <li><b>แก้ไขข้อมูล:</b> แก้ไขชื่อที่แสดง รูปโปรไฟล์ และข้อมูลสวนได้เองทุกเมื่อ</li>
          <li><b>ลบบัญชีและข้อมูลทั้งหมด:</b> ท่านสามารถลบบัญชีพร้อมข้อมูลบนคลาวด์และในเครื่องทั้งหมดได้ด้วยตนเองทันทีที่หน้า <b>ตั้งค่า → บัญชีและคลาวด์ → ลบบัญชีและข้อมูลทั้งหมด</b></li>
        </ul>
      </section>

      <section className="legal-sec">
        <h3>5. ช่องทางติดต่อผู้ดูแลข้อมูล</h3>
        <p>หากมีข้อสงสัยหรือต้องการใช้สิทธิเกี่ยวกับข้อมูลส่วนบุคคล สามารถติดต่อผู้ดูแลแอปมีผลได้โดยตรง</p>
        {CONTACT.line && (
          <a className="btn" href={CONTACT.line} target="_blank" rel="noreferrer">
            <Icon name="chat" size={18} />ติดต่อผู้ดูแลผ่าน LINE
          </a>
        )}
      </section>
    </div>
  )
}

export default function PrivacyPage() {
  const nav = useNavigate()
  return (
    <section className="page">
      <div className="row">
        <button type="button" className="icon-btn back-btn" onClick={() => nav(-1)} aria-label="กลับ">
          <Icon name="back" />
        </button>
        <h1 className="h-sm grow">นโยบายความเป็นส่วนตัว</h1>
      </div>
      <div className="card">
        <PrivacyPolicyContent />
      </div>
    </section>
  )
}
