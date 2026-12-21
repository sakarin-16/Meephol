import { useState } from 'react'
import Sheet from '../../components/Sheet.jsx'
import { Field, NumberInput, toNum, useUi } from '../../components/ui.jsx'
import { num } from '../../lib/format.js'
import { netWeight, round2 } from '../../lib/weigh.js'
import { patchSession } from './session.js'

// ตารางตะกร้า แถวละ 5 พร้อมยอดรวมแถว แตะเพื่อแก้/ลบ
export default function BasketTable({ session: s, readOnly }) {
  const ui = useUi()
  const [edit, setEdit] = useState(null)
  const rows = []
  for (let i = 0; i < s.baskets.length; i += 5) rows.push(s.baskets.slice(i, i + 5))

  const removeLast = async () => {
    const ok = await ui.confirm({ title: 'ลบตะกร้าใบล่าสุด?', ok: 'ลบ', danger: true })
    if (ok) await patchSession(s.id, { baskets: s.baskets.slice(0, -1) })
  }

  if (!s.baskets.length) return <p className="muted">ยังไม่มีตะกร้า</p>
  return (
    <div className="stack-8">
      {!readOnly && <button className="btn btn-danger" onClick={removeLast}>ลบใบล่าสุด</button>}
      <div className="basket-grid">
        {rows.map((row, ri) => (
          <div key={ri} className="basket-row">
            <span className="b-idx muted small">{ri * 5 + 1}–{ri * 5 + row.length}</span>
            {row.map((b) => (
              <button key={b.id} className="b-cell num" disabled={readOnly} onClick={() => setEdit(b)}>
                {num(netWeight(b.scaleKg, b.tareKg))}
              </button>
            ))}
            {Array.from({ length: 5 - row.length }, (_, i) => <span key={`e${i}`} className="b-cell empty" />)}
            <b className="b-sum num">{num(round2(row.reduce((t, b) => t + netWeight(b.scaleKg, b.tareKg), 0)))}</b>
          </div>
        ))}
      </div>
      {edit && <EditBasket s={s} b={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

function EditBasket({ s, b, onClose }) {
  const ui = useUi()
  const [scale, setScale] = useState(String(b.scaleKg))
  const [gradeId, setGradeId] = useState(b.gradeId)
  const n = netWeight(toNum(scale), b.tareKg)
  const save = async () => {
    if (!(n > 0)) return ui.toast('น้ำหนักสุทธิต้องมากกว่า 0')
    await patchSession(s.id, { baskets: s.baskets.map((x) => (x.id === b.id ? { ...x, scaleKg: toNum(scale), gradeId } : x)) })
    onClose()
  }
  const del = async () => {
    await patchSession(s.id, { baskets: s.baskets.filter((x) => x.id !== b.id) })
    onClose()
  }
  return (
    <Sheet title="แก้ตะกร้า" onClose={onClose}
      footer={<><button className="btn btn-danger" onClick={del}>ลบ</button><button className="btn btn-primary grow btn-lg" onClick={save}>บันทึก</button></>}>
      <Field label="น้ำหนักบนตาชั่ง (กก.)" hint={`หักเข่ง ${num(b.tareKg)} กก. → สุทธิ ${num(n)} กก.`}>
        <NumberInput value={scale} onChange={setScale} />
      </Field>
      <div className="row-wrap">
        {s.grades.map((g) => <button key={g.id} className={`chip ${gradeId === g.id ? 'on' : ''}`} onClick={() => setGradeId(g.id)}>{g.name}</button>)}
      </div>
    </Sheet>
  )
}
