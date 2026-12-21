import { type Look, basicLook } from './model'
export const shirts = ['#f47595', '#efa948', '#6ab9d6', '#75c9a0', '#ac8fe2', '#fff1d8']
export const hairColors = ['#422939', '#814330', '#d59b48', '#3b405b', '#a45782']
export const skins = ['#ffe3bf', '#efb385', '#bd795b', '#864b3b']
const ink = '#32192f'
export function Pixel({ look, index, embrace = false, radio = false, speaking = false }: {
  look?: Look; index: number; embrace?: boolean; radio?: boolean; speaking?: boolean
}) {
  const l = look || basicLook(index),
    hair = hairColors[l.tint],
    skin = skins[l.skin],
    shirt = shirts[l.top]
  // Draw on a 28 × 36 grid to keep a crisp silhouette at every scale.
  return (
    <svg className="ypixel" viewBox="0 0 28 36" shapeRendering="crispEdges" aria-hidden>
      <ellipse cx="14" cy="34.4" rx="11" ry="1.4" fill="#28132d50" />
      <g fill={ink}>
        <path d="M8 24h12v8h2v2h-8v-5h-1v5H6v-2h2Z" />
        <path fill="#635278" d="M9 27h4v4H9zm6 0h4v4h-4z" />
        <path fill="#fff2d8" d="M7 32h5v1H7zm9 0h5v1h-5z" />
        {l.hair === 1 && (
          <>
            <path d="M5 11h18v8h2v6H3v-6h2Z" />
            <path fill={hair} d="M6 12h16v9h2v3H4v-3h2Z" />
          </>
        )}
        {l.hair === 2 && (
          <>
            <path d="M9 3h2V1h6v1h2v6H9Z" />
            <path fill={hair} d="M10 4h2V2h4v1h2v4h-8Z" />
          </>
        )}
        <path d="M9 18h10v2h2v2h2v6h-3v1H8v-1H5v-6h2v-2h2Z" />
        <path fill={shirt} d="M9 20h10v1h2v2h1v2h-3v2H9v-2H6v-2h1v-2h2Z" />
        <path fill={skin} d="M6 25h2v2H6zm14 0h2v2h-2z" />
        <path fill="#40193744" d="M8 23h2v3h8v-3h2v2h-1v3H9v-3H8Z" />
        {l.style === 1 ? (
          <path fill={shirt} d="M10 24h8v2h1v2h2v2H7v-2h2v-2h1Z" />
        ) : l.style === 2 ? (
          <path fill="#fff5df" d="M7 22h14v1H7Zm2 3h10v1H9Z" />
        ) : (
          <path fill="#fff6db" d="M12 22h1v1h2v-1h1v2h-1v1h-2v-1h-1Z" />
        )}
        {embrace && (
          <>
            <path d="M16 21h9v5h-9Z" />
            <path fill={shirt} d="M16 22h6v3h-6z" />
            <path fill={skin} d="M22 22h2v3h-2z" />
          </>
        )}
      </g>
      <g className="yhead">
        <path fill={ink} d="M9 5h10v1h2v2h2v5h1v4h-2v1h-2v2h-3v1h-6v-1H8v-2H6v-1H4v-4h1V8h2V6h2Z" />
        <path fill={skin} d="M7 10h14v4h2v2h-2v1h-2v2h-3v1h-4v-1H9v-2H7v-1H5v-2h2Z" />
        <path fill={hair} d="M10 6h8v1h2v1h2v6h-2v-2h-3v-2h-2v2h-4v-1H9v2H8v1H6V9h2V7h2Z" />
        {l.hair === 0 && <path fill={hair} d="M7 8V5h2v1h2V4h5v2h2V5h2v4Z" />}
        {l.hair === 1 && <path fill={hair} d="M6 10h2v10H6zM20 9h2v10h-2zM9 8h10v4H9z" />}
        {l.hair === 3 && <path fill={hair} d="M4 13V8h2V6h2V4h4V3h4v1h4v2h2v1h2v6h-4v-3H9v4H6v-1Z" />}
        <path fill="#fff6cf44" d="M9 8h5v1H9zm7 0h2v1h-2z" />
        <path className="yeyes" fill={ink} d="M10 13h2v3h-2zm6 0h2v3h-2z" />
        <path fill="#e47072" d="M8 16h3v1H8zm9 0h3v1h-3zM13 17h2v1h-2z" />
        {l.hat === 1 ? (
          <path fill="#ff7793" stroke={ink} strokeWidth=".6" d="M17 5h2l2 2 2-2h2v6h-2l-2-2-2 2h-2Z" />
        ) : l.hat === 2 ? (
          <>
            <path fill={shirt} stroke={ink} d="M6 9V6h2V4h3V3h6v1h3v2h2v3h2v2H4V9Z" />
            <path fill="#fff4da" d="M5 9h18v1H5zM12 1h4v2h-4z" />
          </>
        ) : l.hat === 3 ? (
          <path d="M8 13h5v4H8zm7 0h5v4h-5zm-2 1h2" fill="none" stroke={ink} />
        ) : null}
      </g>
      {radio && (
        <g transform={index === 1 ? 'translate(28 0) scale(-1 1)' : undefined}>
          <path fill={ink} d="M19 22h4v5h-4z" />
          <path fill={shirt} d="M19 23h3v3h-3z" />
          <g transform={speaking ? 'translate(-2 -3)' : undefined}>
            <path fill={ink} d="M20 20h4v-5h2v5h1v9h-7Z"/>
            <path fill={index === 0 ? '#69d9ca' : '#ff97ac'} d="M21 21h5v7h-5Z"/>
            <path fill={ink} d="M22 22h3v2h-3zm0 3h3v1h-3zm0 2h3v1h-3Z"/>
            <path fill={speaking ? '#aaff7d' : '#ffdd92'} d="M22 22h3v1h-3Z"/>
            <path fill={ink} d="M18 24h4v4h-4z"/>
            <path fill={skin} d="M19 25h2v2h-2z"/>
            {speaking && <path fill="#ffeb91" d="M27 15h2v1h-2zm1 3h3v1h-3zm-1 3h2v1h-2Z"/>}
          </g>
        </g>
      )}
    </svg>
  )
}
export function Bud({ kind, count }: { kind: number; count: number }) {
  const petal = ['#ff6085', '#fff8df', '#ffb523'][kind]
  return (
    <svg viewBox="0 0 40 48" aria-hidden shapeRendering="crispEdges">
      <ellipse cx="20" cy="44" rx="17" ry="2" fill="#3d173033" />
      <path fill="#863c46" d="M6 27h28v6h-2v4h-2v6h-2v2H12v-2h-2v-6H8v-4H6Z" />
      <path fill="#de7658" d="M10 31h20v5h-2v6H12v-6h-2Z" />
      <path fill="#ffb97a" d="M7 28h26v3H7zm6 5h3v6h-3Z" />
      <path fill="#582339" d="M10 26h20v3H10Z" />
      {count === 0 ? (
        <path fill="#efd69c" d="M18 25h4v3h-4Z" />
      ) : (
        <g transform={'translate(0 ' + (4 - count) * 3 + ')'}>
          <path fill="#2d744a" d={'M19 11h2v' + (17 - (4 - count) * 3) + 'h-2Z'} />
          <path fill="#62ad5a" d="M19 17h-4v-3H9v5h4v2h6zm2-1h4v-3h6v5h-4v2h-6z" />
          {count >= 3 && <path fill={petal} d="M17 7h6v6h-6Z" />}
          {count === 4 &&
            (kind === 0 ? (
              <path fill={petal} d="M14 4h2v2h2V3h4v3h2V4h2v7h-2v2h-8v-2h-2Z" />
            ) : (
              <>
                <path fill={petal} d="M17 2h6v3h4v6h-4v3h-6v-3h-4V5h4Z" />
                <path fill={kind === 1 ? '#ffc348' : '#783736'} d="M18 6h4v4h-4Z" />
              </>
            ))}
        </g>
      )}
    </svg>
  )
}
