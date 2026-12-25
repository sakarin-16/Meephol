import { Link } from 'react-router'
import { money } from '../../lib/format.js'
import ActivityIcon from '../../components/ActivityIcon.jsx'

export default function ActivityRow({ s }) {
  return (
    <Link to={`/activity/${s.activity.id}`} className="list-item act-row">
      <span className="act-ico" aria-hidden="true"><ActivityIcon icon={s.icon} size={32} /></span>
      <span className="grow">
        <b>{s.typeName}</b> <span className="muted small">· {s.plots}</span>
        {s.materials.length > 0 && <span className="small act-mat">{s.materials.join(' · ')}</span>}
        {s.activity.note && <span className="small muted act-mat">{s.activity.note}</span>}
      </span>
      {s.cost > 0 && <span className="small num">{money(s.cost)}</span>}
    </Link>
  )
}
