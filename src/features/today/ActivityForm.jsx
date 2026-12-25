import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import Icon from '../../components/Icon.jsx'
import ActivityIcon from '../../components/ActivityIcon.jsx'
import DateField from '../../components/DateField.jsx'
import BlobImg from '../../components/BlobImg.jsx'
import ProductPicker from '../../components/ProductPicker.jsx'
import { Field, NumberInput, toNum, useUi } from '../../components/ui.jsx'
import { db } from '../../db/db.js'
import { insert, update, softDelete } from '../../db/repo.js'
import { trackEvent } from '../../lib/analytics.js'
import { useActivities, useActivityTypes, useLedgers, useMovesAll, usePlots, usePlotsAll, useProducts, useProductsAll } from '../../db/hooks.js'
import { useGardenId } from '../../GardenContext.js'
import { money, num, todayLocal } from '../../lib/format.js'
import { resolveItem } from './items.js'
import { unitsOf } from '../stock/units.js'
import { resizeImage } from './photos.js'
import { uuid } from '../../lib/uuid.js'

const MAX_PHOTOS = 3
const newItem = (productId = '', qty = '', unit = '') => ({ key: uuid(), productId, qty, unit })
const parseStrictNum = (v) => {
  const s = String(v ?? '').trim()
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

// ฟอร์มบันทึกงาน: /activity/new/:typeId และ /activity/:id (แก้ไข)
// key ตามพารามิเตอร์ เพื่อให้เริ่มฟอร์มใหม่เมื่อเปลี่ยนงาน
export default function ActivityFormRoute() {
  const { id, typeId } = useParams()
  return <ActivityForm key={id || `new-${typeId}`} />
}

function ActivityForm() {
  const { id, typeId: typeParam } = useParams()
  const [search] = useSearchParams()
  // จดงานย้อนหลังจากปฏิทิน: /activity/new/:typeId?date=YYYY-MM-DD
  const dateParam = /^\d{4}-\d{2}-\d{2}$/.test(search.get('date') || '') ? search.get('date') : null
  const isEdit = !!id
  const nav = useNavigate()
  const ui = useUi()
  const gardenId = useGardenId()
  const types = useActivityTypes()
  const plots = usePlots()
  const plotsAll = usePlotsAll()
  const products = useProducts()
  const productsAll = useProductsAll()
  const activities = useActivities()
  const moves = useMovesAll()
  const ledgers = useLedgers()
  const existing = useLiveQuery(() => (id ? db.activities.get(id) : null), [id])
  const existingPhotos = useLiveQuery(() => (id ? db.photos.where({ activityId: id }).filter((p) => !p.deletedAt).toArray() : []), [id])

  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const fileRef = useRef()

  // เตรียมค่าเริ่มต้น (แก้ไข: จากงานเดิม / ใหม่: จากงานล่าสุดประเภทเดียวกัน)
  useEffect(() => {
    if (f || !types || !plots || !products || !activities || !moves || existingPhotos === undefined) return
    if (isEdit) {
      if (existing === undefined) return
      if (!existing || existing.deletedAt || existing.gardenId !== gardenId) return setF({ missing: true })
      const uses = moves.filter((m) => m.activityId === id && m.type === 'use' && !m.deletedAt)
      setF({
        date: existing.date,
        typeId: existing.typeId,
        plotIds: existing.plotIds || [],
        items: uses.map((m) => newItem(m.productId, String(m.enteredQty ?? m.qty), m.enteredUnit || '')),
        extraCost: existing.extraCost ? String(existing.extraCost) : '',
        extraNote: existing.extraNote || '',
        note: existing.note || '',
        photos: existingPhotos.map((p) => ({ key: p.id, id: p.id, blob: p.blob })),
        showItems: uses.length > 0,
      })
      return
    }
    const type = types.find((t) => t.id === typeParam) || types[0]
    if (!type) return setF({ missing: true })
    const last = activities.filter((a) => a.typeId === type.id).sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))[0]
    const liveProductIds = new Set((products || []).map((p) => p.id))
    const lastUses = last
      ? moves.filter((m) => m.activityId === last.id && m.type === 'use' && !m.deletedAt && liveProductIds.has(m.productId))
      : []
    const livePlotIds = new Set((plots || []).map((p) => p.id))
    setF({
      date: dateParam || todayLocal(),
      typeId: type.id,
      plotIds: (last?.plotIds || []).filter((pid) => livePlotIds.has(pid)),
      items: lastUses.length ? lastUses.map((m) => newItem(m.productId, String(m.enteredQty ?? m.qty), m.enteredUnit || '')) : type.usesStock ? [newItem()] : [],
      extraCost: '',
      extraNote: '',
      note: '',
      photos: [],
      showItems: type.usesStock || lastUses.length > 0,
      prefilled: !!last,
    })
  }, [f, types, plots, products, activities, moves, existing, existingPhotos, isEdit, id, typeParam, gardenId, dateParam])

  // ของที่งานนี้ใช้ไปเดิม (ตอนแก้ไขต้องคืนกลับก่อนเช็กว่าพอไหม)
  const ownUse = useMemo(() => {
    const m = new Map()
    if (!isEdit || !moves) return m
    for (const mv of moves) if (mv.activityId === id && mv.type === 'use' && !mv.deletedAt) m.set(mv.productId, (m.get(mv.productId) || 0) + mv.qty)
    return m
  }, [isEdit, moves, id])

  if (!f || !types || !plots || !products || !productsAll || !ledgers) return <section className="page" />
  if (f.missing) return <section className="page"><p>ไม่พบงานนี้</p></section>

  const type = types.find((t) => t.id === f.typeId)
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }))
  const setItem = (key, patch) => set('items', f.items.map((it) => (it.key === key ? { ...it, ...patch } : it)))
  const togglePlot = (pid) => set('plotIds', f.plotIds.includes(pid) ? f.plotIds.filter((x) => x !== pid) : [...f.plotIds, pid])

  // ประมาณต้นทุนวัสดุตามราคาเฉลี่ยปัจจุบัน
  const itemInfo = (it) => resolveItem(it, productsAll, ledgers, ownUse)
  const infos = f.items.map((it) => ({ it, ...itemInfo(it) }))
  const usedTotals = new Map()
  infos.forEach((x) => x.p && x.base > 0 && usedTotals.set(x.p.id, (usedTotals.get(x.p.id) || 0) + x.base))
  const extraParsed = parseStrictNum(f.extraCost)
  const estTotal = infos.reduce((s, x) => s + (x.base > 0 ? (x.est || 0) : 0), 0) + Math.max(0, extraParsed || 0)

  const addPhotos = async (files) => {
    if (!files?.length || photoBusy) return
    const room = Math.max(0, MAX_PHOTOS - f.photos.length)
    if (room <= 0) return ui.toast(`แนบรูปได้สูงสุด ${MAX_PHOTOS} รูป`)
    const picked = [...files].slice(0, room)
    if (files.length > room) ui.toast(`แนบรูปได้สูงสุด ${MAX_PHOTOS} รูป`)
    setPhotoBusy(true)
    try {
      const results = await Promise.allSettled(picked.map((file) => resizeImage(file)))
      const blobs = results.filter((r) => r.status === 'fulfilled' && r.value instanceof Blob).map((r) => r.value)
      if (blobs.length < picked.length) {
        ui.toast('บางรูปอ่านไม่ได้ (รองรับ JPG / PNG / WebP)')
      }
      if (blobs.length) {
        setF((s) => ({
          ...s,
          photos: [...s.photos, ...blobs.map((blob) => ({ key: uuid(), blob }))].slice(0, MAX_PHOTOS),
        }))
      }
    } finally {
      setPhotoBusy(false)
    }
  }

  const save = async () => {
    if (busy || photoBusy) return
    if (f.extraCost.trim() !== '' && (extraParsed === null || extraParsed < 0)) {
      return ui.toast('กรุณาใส่ค่าใช้จ่ายอื่นเป็นตัวเลขที่ไม่ติดลบ')
    }
    for (const x of infos) {
      if (x.p && String(x.it.qty ?? '').trim() !== '') {
        const qn = parseStrictNum(x.it.qty)
        if (qn === null || qn < 0) return ui.toast(`กรุณาใส่จำนวน "${x.p.name}" ให้ถูกต้อง`)
      }
    }
    const items = infos.filter((x) => x.p && x.base > 0)
    const cleanExtra = Math.max(0, extraParsed || 0)
    setBusy(true)
    try {
      await db.transaction('rw', db.activities, db.stockMoves, db.photos, async () => {
        const data = {
          date: f.date,
          typeId: f.typeId,
          plotIds: f.plotIds,
          extraCost: cleanExtra,
          extraNote: f.extraNote.trim(),
          note: f.note.trim(),
        }
        let actId = id
        if (isEdit) {
          const cur = await db.activities.get(id)
          if (!cur || cur.deletedAt || cur.gardenId !== gardenId) throw new Error('งานนี้ถูกลบไปแล้ว')
          await update('activities', id, data)
          const old = await db.stockMoves.where({ activityId: id }).filter((m) => !m.deletedAt).toArray()
          for (const m of old) await softDelete('stockMoves', m.id)
        } else {
          actId = (await insert('activities', { gardenId, ...data })).id
        }
        for (const x of items) {
          await insert('stockMoves', {
            gardenId, productId: x.p.id, type: 'use', activityId: actId, date: f.date,
            qty: x.base, enteredQty: toNum(x.it.qty), enteredUnit: x.unit,
          })
        }
        const keep = new Set(f.photos.filter((p) => p.id).map((p) => p.id))
        for (const p of existingPhotos || []) if (!keep.has(p.id)) await softDelete('photos', p.id)
        for (const p of f.photos.filter((p) => !p.id && p.blob instanceof Blob)) await insert('photos', { gardenId, activityId: actId, blob: p.blob })
      })
      ui.toast(isEdit ? 'แก้ไขงานแล้ว' : `บันทึก${type?.name || 'งาน'}แล้ว`)
      trackEvent('activity_saved', {
        is_edit: isEdit,
        has_stock: items.length > 0,
        has_extra_cost: Boolean(cleanExtra),
        has_photo: f.photos.length > 0,
      })
      nav(isEdit || dateParam ? -1 : '/')
    } catch (e) {
      ui.toast(e?.message || 'บันทึกงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    const ok = await ui.confirm({ title: 'ลบงานนี้?', text: 'ของที่ตัดสต็อกไปจะคืนกลับเข้าสต็อก และต้นทุนของงานนี้จะหายจากรายงาน', ok: 'ลบงาน', danger: true })
    if (!ok) return
    await db.transaction('rw', db.activities, db.stockMoves, db.photos, async () => {
      await softDelete('activities', id)
      for (const m of await db.stockMoves.where({ activityId: id }).toArray()) if (!m.deletedAt) await softDelete('stockMoves', m.id)
      for (const p of await db.photos.where({ activityId: id }).toArray()) if (!p.deletedAt) await softDelete('photos', p.id)
    })
    ui.toast('ลบงานแล้ว')
    nav(-1)
  }

  const deletedPlotsInUse = f.plotIds.map((pid) => plotsAll?.find((p) => p.id === pid)).filter((p) => p?.deletedAt)

  return (
    <section className="page act-form">
      <div className="row">
        <button className="icon-btn back-btn" onClick={() => nav(-1)} aria-label="กลับ"><Icon name="back" /></button>
        <h1 className="h-sm grow">{isEdit ? 'แก้ไขงาน' : 'บันทึกงาน'}</h1>
        {isEdit && <button className="icon-btn" onClick={remove} aria-label="ลบงาน"><Icon name="trash" /></button>}
      </div>

      <div className="type-chips" role="radiogroup" aria-label="ประเภทงาน">
        {types.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={f.typeId === t.id}
            className={`chip ${f.typeId === t.id ? 'on' : ''}`} onClick={() => set('typeId', t.id)}>
            <ActivityIcon icon={t.icon} size={22} />{t.name}
          </button>
        ))}
      </div>
      {f.prefilled && <p className="hint">ใส่ค่าจากครั้งก่อนให้แล้ว แก้ได้ตามจริง</p>}

      <DateField value={f.date} onChange={(v) => set('date', v)} />

      <div className="field">
        <span>แปลง {f.plotIds.length === 0 && <em className="muted small">(ไม่เลือก = ทั้งสวน)</em>}</span>
        {plots.length === 0 && deletedPlotsInUse.length === 0 ? (
          <p className="muted small">ยังไม่มีแปลง วาดแปลงได้ที่แท็บแปลง</p>
        ) : (
          <div className="row-wrap">
            {plots.map((p) => (
              <button key={p.id} type="button" className={`chip ${f.plotIds.includes(p.id) ? 'on' : ''}`} onClick={() => togglePlot(p.id)} aria-pressed={f.plotIds.includes(p.id)}>
                <span className="dot" style={{ background: p.color }} />{p.name}
              </button>
            ))}
            {deletedPlotsInUse.map((p) => (
              <button key={p.id} type="button" className="chip on chip-gone" onClick={() => togglePlot(p.id)}>{p.name} (ลบแล้ว) ×</button>
            ))}
          </div>
        )}
      </div>

      {f.showItems ? (
        <div className="field">
          <span>ปุ๋ย / ยา ที่ใช้</span>
          {products.length === 0 && infos.length === 0 ? (
            <p className="muted small">ยังไม่มีสินค้าในสต็อก เพิ่มได้ที่แท็บสต็อก</p>
          ) : (
            <div className="items">
              {infos.map(({ it, p, unit, est, noPrice, available }) => {
                const totalUse = p ? usedTotals.get(p.id) : 0
                return (
                  <div key={it.key} className="item-card">
                    <div className="row">
                      <ProductPicker
                        className="grow"
                        products={products}
                        value={it.productId}
                        selectedProduct={p}
                        ledgers={ledgers}
                        onChange={(pid) => setItem(it.key, { productId: pid, unit: '' })}
                      />
                      <button type="button" className="icon-btn" onClick={() => set('items', f.items.filter((x) => x.key !== it.key))} aria-label="เอาออก"><Icon name="close" size={18} /></button>
                    </div>
                    {p && (
                      <>
                        <div className="row">
                          <NumberInput className="input qty-in" value={it.qty} onChange={(v) => setItem(it.key, { qty: v })} placeholder="จำนวน" aria-label="จำนวน" />
                          <div className="row-wrap">
                            {unitsOf(p).map((u) => (
                              <button key={u} type="button" className={`chip ${unit === u ? 'on' : ''}`} onClick={() => setItem(it.key, { unit: u })}>{u}</button>
                            ))}
                          </div>
                        </div>
                        <div className="small item-foot">
                          <span className="muted">เหลือ {num(available)} {p.unit}</span>
                          <span>{noPrice ? <span className="badge">ยังไม่มีราคา</span> : `≈ ${money(est)} บ.`}</span>
                        </div>
                        {totalUse > available && <p className="warn">สต็อกไม่พอ (เหลือ {num(available)} {p.unit}) — บันทึกได้ แต่ยอดจะติดลบ</p>}
                      </>
                    )}
                  </div>
                )
              })}
              {products.length > 0 && (
                <button type="button" className="btn btn-ghost link-btn" onClick={() => set('items', [...f.items, newItem()])}>+ เพิ่มอีกรายการ</button>
              )}
            </div>
          )}
        </div>
      ) : (
        <button type="button" className="btn btn-ghost link-btn" onClick={() => setF((s) => ({ ...s, showItems: true, items: s.items.length ? s.items : [newItem()] }))}>+ เพิ่มปุ๋ย/ยาที่ใช้</button>
      )}

      <div className="grid-2">
        <Field label="ค่าใช้จ่ายอื่น (บาท)">
          <NumberInput value={f.extraCost} onChange={(v) => set('extraCost', v)} placeholder="0" />
        </Field>
        <Field label="เป็นค่าอะไร">
          <input value={f.extraNote} onChange={(e) => set('extraNote', e.target.value)} placeholder="ค่าแรง, น้ำมัน" />
        </Field>
      </div>

      <Field label="บันทึกเพิ่ม">
        <textarea value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="เช่น ใบเริ่มเหลือง, ฝนตกบ่าย" />
      </Field>

      <div className="field">
        <span>รูป ({f.photos.length}/{MAX_PHOTOS})</span>
        <div className="photos">
          {f.photos.map((p) => (
            <div key={p.key} className="photo">
              <BlobImg blob={p.blob} alt="รูปงาน" />
              <button type="button" className="photo-x" onClick={() => set('photos', f.photos.filter((x) => x.key !== p.key))} aria-label="ลบรูป"><Icon name="close" size={16} /></button>
            </div>
          ))}
          {f.photos.length < MAX_PHOTOS && (
            <button type="button" className="photo add" disabled={photoBusy} onClick={() => fileRef.current.click()} aria-label="เพิ่มรูป"><Icon name="camera" /></button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = '' }} />
      </div>

      <div className="save-bar">
        <div className="grow">
          <span className="muted small">ต้นทุนประมาณ</span>
          <div className="est">{money(estTotal)} บาท</div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={save} disabled={busy || photoBusy}>{photoBusy ? 'กำลังย่อรูป...' : isEdit ? 'บันทึกการแก้ไข' : 'บันทึกงาน'}</button>
      </div>
    </section>
  )
}
