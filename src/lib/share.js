// แชร์ไฟล์ (เช่นส่งเข้า LINE) ถ้าเครื่องทำได้ ไม่งั้นหรือถ้าถูกปฏิเสธให้ดาวน์โหลดแทน
// คืน 'shared' | 'cancelled' | 'downloaded'
export function downloadFile(file) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

const browserDeps = () => ({
  canShare: (f) => !!navigator.canShare?.({ files: [f] }),
  share: (f, title) => navigator.share({ files: [f], title }),
  download: downloadFile,
})

export async function shareOrDownload(file, deps = browserDeps(), title) {
  if (deps.canShare(file)) {
    try {
      await deps.share(file, title)
      return 'shared'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled'
    }
  }
  deps.download(file)
  return 'downloaded'
}
