// สีแถบเบราว์เซอร์/แถบสถานะให้ตรงกับหัวแอป (ขาวคลีนในโหมดสว่าง หรือเขียวเข้มในโหมดมืด)
const BAR = { light: '#FFFFFF', dark: '#0E1510' }

export function applyTheme(t) {
  const theme = t === 'dark' ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[theme])
}
