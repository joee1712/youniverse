import { profiles } from '../content'
import { type Look, basicLook, type Snapshot } from './model'
import { shirts, skins, hairColors } from './pixels'

const ink = '#34192f'
const shade = '#481839'
const cream = '#fff3d9'

// Mirroring this head keeps bows and buns on the outside of the hug.
function Face({ look }: { look: Look }) {
  const hair = hairColors[look.tint],
    skin = skins[look.skin],
    shirt = shirts[look.top]
  return (
    <g fill={ink}>
      {look.hair === 2 && (
        <>
          <path d="M3 3h2V1h7v1h2v2h1v5H3Z" />
          <path fill={hair} d="M4 4h2V2h5v1h2v2h1v3H4Z" />
          <path fill={cream} opacity=".35" d="M6 3h4v1H6Z" />
        </>
      )}
      <path d="M2 12h1V9h2V7h2V6h2V5h10v1h2v1h2v2h1v2h1v9h-1v2h-2v1h-2v1h-3v1h-6v-1H8v-2H5v-2H2v-1H1v-4h1Z" />
      <path fill={skin} d="M3 16h3v-5h15v1h2v2h1v5h-1v2h-2v1h-2v1h-3v1h-4v-1H9v-2H6v-2H3Z" />
      <path fill={shade} opacity=".18" d="M3 16h2v2H3ZM7 15h2v5h1v2H9v-1H7Z" />
      <path fill={hair} d="M3 12h1V9h2V8h2V7h2V6h8v1h3v1h1v2h1v2h1v2h-3v-1h-3v-2h-1v3h-5v-1h-1v2H8v3H6v-3H3Z" />
      {look.hair === 0 && (
        <>
          <path d="M6 8V5h3v1h3V4h4v2h2V5h2v4Z" />
          <path fill={hair} d="M7 9V6h1v1h5V5h2v2h4v2Z" />
        </>
      )}
      {look.hair === 1 && (
        <>
          <path fill={hair} d="M3 12h5v9H6v3H4v-3H3ZM9 10h13v4H9Z" />
          <path fill={shade} opacity=".32" d="M4 17h1v5H4Zm2-2h1v4H6Z" />
        </>
      )}
      {look.hair === 3 && (
        <>
          <path d="M1 10h2V8h2V6h3V5h3V4h5v1h4v1h2v2h2v2h1v5h-2v-2H5v3H1Z" />
          <path
            fill={hair}
            d="M2 11h2V9h2V7h3V6h3V5h3v1h4v1h2v2h2v2h1v3h-2v-2h-2v2h-3v-2h-2v2h-3v-2h-2v3H6v-1H4v1H2Z"
          />
        </>
      )}
      <path fill={cream} opacity=".32" d="M6 10h2V9h4v1H9v1H6Zm8-1h2v1h-2Z" />
      <path d="M10 16h1v1h2v-1h1v2h-4Zm8 0h1v1h2v-1h1v2h-4ZM14 20h1v1h2v-1h1v1h-1v1h-2v-1h-1Z" />
      <path fill={look.skin === 3 ? '#fb988f' : '#f0787d'} d="M8 18h4v2H8zm12 0h3v2h-3Z" />
      {look.hat === 1 ? (
        <>
          <path d="M1 7h4v1h2v1h1V8h2V7h4v8h-4v-1H8v-1H7v1H5v1H1Z" />
          <path fill="#f97196" d="M2 8h3v1h1v1h3V9h1V8h3v6h-3v-1H9v-1H6v1H5v1H2Z" />
          <path fill={cream} d="M3 9h2v1H3zm4 1h1v2H7Z" />
        </>
      ) : look.hat === 2 ? (
        <>
          <path d="M2 10h1V7h2V5h3V4h4V2h5v2h3v1h2v2h2v3h1v4H1v-4Z" />
          <path fill={shirt} d="M4 10V8h2V6h3V5h10v1h2v2h2v2ZM2 11h22v2H2Z" />
          <path fill={cream} d="M13 3h3v2h-3ZM3 11h20v1H3Z" />
          <path fill={cream} opacity=".35" d="M7 7h3v1H8v1H7Z" />
        </>
      ) : look.hat === 3 ? (
        <path fill="none" stroke={ink} d="M8.5 14.5h6v5h-6Zm9 0h6v5h-6Zm-3 2h3" />
      ) : null}
    </g>
  )
}

function Body({ look }: { look: Look }) {
  const shirt = shirts[look.top]
  return (
    <g fill={ink}>
      {look.hair === 1 && (
        <>
          <path d="M11 18h13v19H11v-1H9v-5h1v-8h1Z" />
          <path fill={hairColors[look.tint]} d="M12 19h10v17H12v-1h-2v-3h1v-8h1Z" />
        </>
      )}
      <path d="M17 39h14v10h-8v-4h-1v3h-7v-4h2Z" />
      <path fill="#70618a" d="M18 41h3v3h-3zm6 1h5v3h-5Z" />
      <path fill={cream} d="M16 45h5v2h-5zm8 1h6v2h-6Z" />
      <path d="M16 32h2v-2h12v1h3v12h-3v1H16Z" />
      <path fill={shirt} d="M17 33h2v-2h10v1h3v10h-3v1H17Z" />
      {look.style === 1 ? (
        <>
          <path d="M16 38h15v6H15v-3h1Z" />
          <path fill={shirt} d="M17 38h13v5H16v-2h1Z" />
        </>
      ) : look.style === 2 ? (
        <path fill={cream} d="M17 34h14v1H17zm0 6h14v1H17Z" />
      ) : (
        <path fill={cream} d="M24 32h2v1h1v-1h2v2h-1v1h-1v1h-1v-1h-1v-1h-1Z" />
      )}
      <path fill={shade} opacity=".22" d="M17 40h3v2h10v1H17Z" />
    </g>
  )
}

// The outside arms cross the seam at different heights. The far arms
// are behind the two torsos so there are only two hands in the foreground.
function Arm({ look }: { look: Look }) {
  return (
    <g fill={ink}>
      <path d="M17 -3h4v1h1v2h2v1h5V0h6v-1h4v1h2v4h-2v1h-5v1H23V5h-4V4h-2V3h-1v-5h1Z" />
      <path fill={shirts[look.top]} d="M17 -2h3v1h1v2h2v1h7V1h4v3h-1v1H23V4h-4V3h-2Z" />
      <path fill={shade} opacity=".24" d="M17 1h1v1h2v1h3v1h10v1H23V4h-4V3h-2Z" />
      <path fill={cream} opacity=".34" d="M18 -2h2v1h-2zm2 1h1v2h-1Z" />
      <path fill={skins[look.skin]} d="M35 1h1V0h3v1h1v2h-2v1h-3Z" />
      <path fill={shade} opacity=".2" d="M35 3h3v1h-3Z" />
      {look.style === 2 && <path fill={cream} d="M28 2h2v3h-2Z" />}
    </g>
  )
}

export function HugScene({ data }: { data: Snapshot }) {
  const [a, b] = profiles.map((p, i) => data.looks[p] || basicLook(i))
  return (
    <svg className="yembrace" viewBox="0 0 64 54" aria-hidden="true" shapeRendering="crispEdges">
      <ellipse cx="32" cy="49" rx="22" ry="2" fill="#74334d" opacity=".16" />
      <g className="ycuddle">
        <path fill={ink} d="M22 26h18v12H22Z" />
        <Body look={a} />
        <g transform="translate(64 0) scale(-1 1)">
          <Body look={b} />
        </g>
        <g transform="translate(64 31) scale(-1 1)">
          <Arm look={b} />
        </g>
        <g transform="translate(0 36)">
          <Arm look={a} />
        </g>
        <path fill={shirts[b.top]} d="M30 29h3v2h3v2h-6Z" />
        <path fill={skins[b.skin]} d="M26 30h3v1h-3Z" />
        <g transform="translate(7 6)">
          <Face look={a} />
        </g>
        <g transform="translate(56 8) scale(-1 1)">
          <Face look={b} />
        </g>
      </g>
      <g className="yhug-heart">
        <path fill="#7d2549" d="M27 3h1V2h3v1h2V2h3v1h1v4h-1v1h-1v1h-1v1h-1v1h-2v-1h-1V9h-1V8h-1V7h-1Z" />
        <path fill="#ff7092" d="M28 3h3v1h2V3h3v3h-1v1h-1v1h-1v2h-2V8h-1V7h-1V6h-1Z" />
        <path fill="#fff5d8" d="M29 4h1v1h-1Z" />
      </g>
      <path
        className="yheart-glow"
        fill="#e6a041"
        d="M3 18h1v2h2v1H4v2H3v-2H1v-1h2Zm56 10h1v2h2v1h-2v2h-1v-2h-2v-1h2Z"
      />
      <path
        className="yheart-glow"
        fill="#ec7891"
        d="M6 33h1v1h1v1h-1v1H6v-1H5v-1h1Zm52-18h1v1h1v1h-1v1h-1v-1h-1v-1h1Z"
      />
    </svg>
  )
}
