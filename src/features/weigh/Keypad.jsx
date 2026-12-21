const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'del']

export default function Keypad({ onKey }) {
  return (
    <div className="keypad" data-tour="weigh-keypad">
      {KEYS.map((k) => (
        <button key={k} type="button" className={`key ${k === 'del' ? 'key-del' : ''}`} onClick={() => onKey(k)} aria-label={k === 'del' ? 'ลบ' : k}>
          {k === 'del' ? 'ลบ' : k}
        </button>
      ))}
    </div>
  )
}
