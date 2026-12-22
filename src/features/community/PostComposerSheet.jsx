import { useRef, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import Sheet from '../../components/Sheet.jsx'
import { Field, useUi } from '../../components/ui.jsx'
import { Switch } from '../../components/ListGroup.jsx'
import { useGarden } from '../../db/hooks.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { imageFileToProductPhoto } from '../../lib/productPhoto.js'
import { MEMBER_CATEGORIES, POST_CATEGORIES, createPost, resolveAuthorName } from '../../lib/community.js'

export default function PostComposerSheet({ onCreated, onClose }) {
  const auth = useAuth()
  const garden = useGarden()
  const ui = useUi()
  const fileRef = useRef()
  const categories = auth?.isAdmin ? POST_CATEGORIES : MEMBER_CATEGORIES
  const [category, setCategory] = useState(auth?.isAdmin ? 'ประกาศ' : 'ถามปัญหา')
  const [isPinned, setIsPinned] = useState(Boolean(auth?.isAdmin))
  const [body, setBody] = useState('')
  const [photo, setPhoto] = useState(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const pickCategory = (c) => {
    setCategory(c)
    if (auth?.isAdmin) setIsPinned(c === 'ประกาศ')
  }

  const pickPhoto = async (file) => {
    if (!file) return
    setPhotoBusy(true)
    try {
      const dataUrl = await imageFileToProductPhoto(file)
      setPhoto(dataUrl)
    } catch (e) {
      ui.toast(e?.message || 'อ่านรูปไม่ได้')
    } finally {
      setPhotoBusy(false)
    }
  }

  const submit = async () => {
    if (!body.trim()) return setErr('พิมพ์ข้อความก่อนลงโพสต์')
    setErr('')
    setSaving(true)
    try {
      const authorName = resolveAuthorName(auth.user, garden?.name, auth.isAdmin, auth.displayName)
      const post = await createPost({
        authorId: auth.user.id,
        authorName,
        authorAvatar: auth.avatarUrl || null,
        authorIsAdmin: auth.isAdmin,
        category,
        body,
        photoUrl: photo,
        isPinned: auth.isAdmin && isPinned,
      })
      ui.toast(category === 'ประกาศ' ? 'ลงประกาศเรียบร้อยแล้ว' : 'ลงโพสต์เรียบร้อยแล้ว')
      onCreated?.(post)
      onClose?.()
    } catch (e) {
      setErr(e?.message || 'ลงโพสต์ไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      title="ตั้งโพสต์ใหม่"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary btn-block btn-lg" onClick={submit} disabled={saving || photoBusy}>
          {saving ? 'กำลังลงโพสต์...' : category === 'ประกาศ' ? 'ลงประกาศจากผู้ดูแล' : 'ลงโพสต์'}
        </button>
      }
    >
      {auth?.isAdmin && (
        <label className="admin-pin-row">
          <span className="grow">
            <b>📌 ปักหมุดไว้บนสุด</b>
            <span className="small muted">แสดงบนสุดของชุมชนและขึ้นแถบแจ้งเตือนหน้าวันนี้</span>
          </span>
          <Switch checked={isPinned} onChange={setIsPinned} label="ปักหมุดไว้บนสุด" />
        </label>
      )}

      <div className="field">
        <span>เลือกหมวดหมู่</span>
        <div className="row-wrap">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip ${category === c ? (c === 'ประกาศ' ? 'on chip-gold' : 'on') : ''}`}
              onClick={() => pickCategory(c)}
            >
              {c === 'ประกาศ' ? '📢 ประกาศ' : c}
            </button>
          ))}
        </div>
      </div>

      <Field label="ข้อความ" error={err}>
        <textarea
          className="post-textarea"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={category === 'ประกาศ'
            ? 'พิมพ์ประกาศแจ้งชาวสวน เช่น อัปเดตแอปหรือข่าวสารสำคัญ...'
            : 'พิมพ์คำถาม อาการใบ/ลูก หรือเคล็ดลับการดูแลสวนที่อยากแชร์...'}
          maxLength={3000}
          autoFocus
        />
      </Field>

      <div className="field">
        <span>แนบรูปภาพจากสวน (ไม่บังคับ)</span>
        {photo ? (
          <div className="prod-photo-row">
            <img src={photo} alt="" className="prod-photo-preview" />
            <div className="prod-photo-actions">
              <button type="button" className="btn" onClick={() => fileRef.current.click()} disabled={photoBusy}>เปลี่ยนรูป</button>
              <button type="button" className="btn btn-danger" onClick={() => setPhoto(null)}>ลบรูป</button>
            </div>
          </div>
        ) : (
          <button type="button" className="prod-photo-add" onClick={() => fileRef.current.click()} disabled={photoBusy}>
            <Icon name="camera" size={22} />
            <span>{photoBusy ? 'กำลังย่อรูป...' : 'ถ่ายรูป หรือเลือกรูปจากสวน'}</span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) pickPhoto(file)
          }}
        />
      </div>
    </Sheet>
  )
}
