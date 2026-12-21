import { toBlob, toJpeg } from 'html-to-image'
import { jsPDF } from 'jspdf'

// บิลเป็นรูป PNG (สำหรับบันทึกลงเครื่อง / ส่งในแชท)
export async function makeBillPng(node) {
  return toBlob(node, { pixelRatio: 2, backgroundColor: '#ffffff' })
}

// แปลงบิล (HTML) เป็นรูป แล้วใส่ลง PDF ขนาด A4 แนวตั้ง (หลายหน้าถ้ายาว)
export async function makeBillPdf(node) {
  const png = await toJpeg(node, { pixelRatio: 2, quality: 0.92, backgroundColor: '#ffffff' })
  const img = await new Promise((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = reject
    i.src = png
  })
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const pageW = 210
  const pageH = 297
  const imgH = (img.height * pageW) / img.width
  let y = 0
  let page = 0
  while (y < imgH - 0.5) {
    if (page) pdf.addPage()
    pdf.addImage(png, 'JPEG', 0, -y, pageW, imgH)
    y += pageH
    page += 1
  }
  return pdf.output('blob')
}
