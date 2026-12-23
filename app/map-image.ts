// Use the browser's decoder for phone orientation, then export only the displayed pixels.
export async function prepareMapPhoto(file: File) {
  if (!file.size || file.size > 40 * 1024 * 1024) throw Error('Choose a photo under 40 MB.')
  if (file.type && !/^image\/(jpeg|jpg|pjpeg|png|webp|gif|heic|heif|avif|bmp)$/i.test(file.type))
    throw Error('Choose a photo, such as JPG or PNG.')
  const url = URL.createObjectURL(file)
  const img = new Image()
  const canvas = document.createElement('canvas')
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(Error('This photo could not be opened. Try a JPG or PNG.'))
      img.src = url
    })
    const ctx = canvas.getContext('2d')
    if (!ctx || !img.naturalWidth || !img.naturalHeight) throw Error('Please choose a different photo.')
    for (const edge of [1800, 1320, 960]) {
      const ratio = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight))
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio))
      ctx.fillStyle = '#fff6e6'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86))
      if (blob?.size && blob.size <= 2 * 1024 * 1024) return blob
    }
    throw Error('Choose a smaller photo.')
  } finally {
    canvas.width = canvas.height = 0
    URL.revokeObjectURL(url)
  }
}

export async function saveMapPhoto(blob: Blob, details?: object) {
  const form = new FormData()
  form.append('image', blob, 'memory.jpg')
  if (details) form.append('details', JSON.stringify(details))
  const res = await fetch(details ? '/api/room' : '/api/map-photo', { method: 'POST', body: form })
  if (res.status === 401) location.replace('/login')
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw Error(data?.error || 'Photo upload failed. Check your connection and retry.')
  return data
}
