import { useRef, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { Field, useUi } from '../../components/ui.jsx'
import { imageFileToAvatar } from '../../lib/productPhoto.js'
import { useAuth } from './AuthContext.jsx'

export default function ProfileSheet({ onClose }) {
  const auth = useAuth()
  const ui = useUi()
  const fileRef = useRef()
  const [name, setName] = useState(auth?.displayName || '')
  const [avatar, setAvatar] = useState(auth?.avatarUrl || null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const initial = (name || auth?.user?.email || 'U').trim().charAt(0).toUpperCase()

  const pickAvatar = async (file) => {
    if (!file) return
    setPhotoBusy(true)
    try {
      const dataUrl = await imageFileToAvatar(file, 240)
      setAvatar(dataUrl)
    } catch (e) {
      ui.toast(e?.message || 'อ่านรูปไม่ได้')
    } finally {
      setPhotoBusy(false)
    }
  }

  const save = async () => {
    if (!name.trim()) return setErr('กรุณาใส่ชื่อที่แสดง')
    setErr('')
    setSaving(true)
    try {
      await auth.updateProfile({ displayName: name.trim(), avatarUrl: avatar })
      ui.toast('บันทึกชื่อและรูปโปรไฟล์แล้ว')
      onClose?.()
    } catch (e) {
      setErr(e?.message || 'บันทึกไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      title="แก้ไขโปรไฟล์"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary btn-block btn-lg" onClick={save} disabled={saving || photoBusy}>
          {saving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
        </button>
      }
    >
      <div className="profile-editor-head">
        {avatar ? (
          <img src={avatar} alt="" className="profile-avatar-lg" />
        ) : (
          <span className={`profile-avatar-lg placeholder ${auth?.isAdmin ? 'admin' : ''}`} aria-hidden="true">{initial}</span>
        )}
        <div className="row-wrap profile-avatar-btns">
          <button type="button" className="btn" onClick={() => fileRef.current.click()} disabled={photoBusy}>
            <Icon name="camera" size={18} />
            {photoBusy ? 'กำลังย่อรูป...' : avatar ? 'เปลี่ยนรูปโปรไฟล์' : 'เลือกรูปโปรไฟล์'}
          </button>
          {avatar && (
            <button type="button" className="btn btn-danger" onClick={() => setAvatar(null)}>
              ลบรูป
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) pickAvatar(file)
          }}
        />
      </div>

      <Field label="ชื่อที่แสดงในแอปและชุมชน" error={err} hint="ชื่อและรูปนี้จะอัปเดตทั้งบนโพสต์และคอมเมนต์เก่าของคุณด้วย">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={auth?.isAdmin ? 'เช่น ผู้ดูแล (คุณต้อ)' : 'เช่น สวนลุงสมชาย'}
          maxLength={40}
          autoFocus
        />
      </Field>
    </Sheet>
  )
}
