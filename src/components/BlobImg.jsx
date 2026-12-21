import { useEffect, useState } from 'react'

export default function BlobImg({ blob, alt = '', ...rest }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url ? <img src={url} alt={alt} {...rest} /> : null
}
