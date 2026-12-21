// แหล่งภาพดาวเทียม เปลี่ยนที่นี่ที่เดียว
export const TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
export const TILE_ATTRIBUTION = 'Esri, Maxar, Earthstar Geographics'
export const DEFAULT_CENTER = [13.736, 100.523]
export const DEFAULT_ZOOM = 6
export const APP_VERSION = '0.4.0'

// ช่องทางติดต่อผู้ดูแลแอป (เว้นว่าง = ไม่แสดงปุ่มนั้น)
// line: LINE ID แบบมี @ สำหรับบัญชีทางการ เช่น '@meephon' หรือ ID ส่วนตัว · phone: เบอร์โทร · facebook: ลิงก์เพจ · email
export const CONTACT = {
  line: '',
  phone: '',
  facebook: '',
  email: '',
}
