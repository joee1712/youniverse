// Use the same seekable response for dashboard files in the local demo as in object storage.
export function localVideo(bytes: Uint8Array, mime: string, range: string | null) {
  const size = bytes.byteLength
  const headers = new Headers({
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store',
  })
  if (!range) {
    headers.set('Content-Length', String(size))
    return new Response(new Uint8Array(bytes), { headers })
  }
  const parts = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
  const start = parts?.[1] ? Number(parts[1]) : Math.max(0, size - Number(parts?.[2] || 0))
  const end = parts?.[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1
  if (!parts || start > end || start >= size) {
    headers.set('Content-Range', 'bytes */' + size)
    return new Response(null, { status: 416, headers })
  }
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  headers.set('Content-Length', String(end - start + 1))
  return new Response(new Uint8Array(bytes.subarray(start, end + 1)), { status: 206, headers })
}
