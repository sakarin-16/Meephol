// แมปอิโมจิประเภทงานมาตรฐานของมีผลเป็นชุดไอคอนสีน้ำพฤกษศาสตร์ (คงความเข้ากันได้ 100% กับข้อมูลเดิมใน DB/Cloud)
export const WATERCOLOR_ACTIVITY_ICONS = {
  '💧': '/icons/activities/water.png',
  '🌱': '/icons/activities/fert.png',
  '🧴': '/icons/activities/spray.png',
  '✂️': '/icons/activities/prune.png',
  '✂': '/icons/activities/prune.png',
  '🌿': '/icons/activities/weed.png',
  '🌼': '/icons/activities/flower.png',
  '🧺': '/icons/activities/harvest.png',
  '📝': '/icons/activities/other.png',
}

export function activityIconSrc(icon) {
  return icon ? (WATERCOLOR_ACTIVITY_ICONS[icon] || '') : ''
}

export default function ActivityIcon({ icon, size = 24, className = '' }) {
  const src = activityIconSrc(icon)
  if (src) {
    return (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className={`act-wc-img ${className}`.trim()}
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`act-wc-emoji ${className}`.trim()}
      style={{ fontSize: Math.round(size * 0.62) }}
    >
      {icon || '📝'}
    </span>
  )
}
