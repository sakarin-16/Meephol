// แหล่งภาพดาวเทียม เปลี่ยนที่นี่ที่เดียว
export const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
export const TILE_ATTRIBUTION = 'Esri, Maxar, Earthstar Geographics'
export const DEFAULT_CENTER = [13.736, 100.523]
export const DEFAULT_ZOOM = 6

/* global __APP_VERSION__, __BUILD_STAMP__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.5.0'
export const APP_BUILD = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : ''
export const APP_VERSION_LABEL = APP_BUILD ? `${APP_VERSION} (${APP_BUILD})` : APP_VERSION

// ช่องทางติดต่อผู้ดูแลแอป (เว้นว่าง = ไม่แสดงปุ่มนั้น)
// line: ลิงก์เต็ม https://line.me/ti/p/... หรือ LINE ID (เช่น '@meephon') · phone: เบอร์โทร · facebook: ลิงก์เพจ · email
export const CONTACT = {
  line: 'https://line.me/ti/p/Nm1LJdqUxF',
  phone: '',
  facebook: '',
  email: '',
}
