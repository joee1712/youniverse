import { Sprite } from '../art'
export function Dock({ hug, hearts, terms, talk, voice, here }: {
  hug: () => void
  hearts: () => void
  terms: () => void
  talk: () => void
  voice: boolean
  here: string
}) {
  return (
    <nav className="dock yfive paws-bar" aria-label="Our activities">
      <button onClick={hug} aria-label="Virtual Hug">
        <svg className="sprite" viewBox="0 0 26 22" shapeRendering="crispEdges" aria-hidden>
          <path fill="#2a1634" d="M3 5V2h5v2h10V2h5v6h2v10h-3v3H4v-3H1V8h2Z"/>
          <path fill="#ffcc94" d="M4 4h3v2h5v12H4v-2H2V9h2Z"/>
          <path fill="#fff3db" d="M22 4h-3v2h-6v12h9v-2h2V9h-2Z"/>
          <path fill="#53243b" d="M5 9h2v2H5zm4 0h2v2H9zm6 0h2v2h-2zm4 0h2v2h-2Z"/>
          <path fill="#ff6b8d" d="M8 14h2v-2h2v2h2v-2h2v2h2v3h-2v2h-2v2h-2v-2h-2v-2H8Z"/>
          <path fill="#ff99a4" d="M3 11h3v2H3zm17 0h3v2h-3Z"/>
        </svg>
        <span>Hug</span>
      </button>
      <button onClick={hearts} aria-label="Two Hearts">
        <Sprite name="sync" /><span>Two Hearts</span>
        {here && <i className="liveDot" title={here + ' is here'} />}
      </button>
      <button onClick={terms} aria-label="Terms & Conditions">
        <svg className="sprite" viewBox="0 0 24 22" shapeRendering="crispEdges" aria-hidden>
          <path fill="#2b1736" d="M4 1h16v2h2v5h-4v11h-2v2H2v-2H1v-5h3Z"/>
          <path fill="#ffdfab" d="M6 3h12v2h-2v14H5v-3h1Z"/>
          <path fill="#e89d73" d="M18 3h2v3h-2zM3 16h10v3H3Z"/>
          <path fill="#a3545d" d="M8 5h6v1H8zm0 3h6v1H8zm0 3h4v1H8Z"/>
          <path fill="#ff6086" d="M13 13h3v2h2v-2h3v4h-2v2h-1v2h-2v-2h-1v-2h-2Z"/>
        </svg>
        <span>Terms</span>
      </button>
      <button onClick={talk} aria-label="Walkie-Talkie" disabled={!voice} title={voice ? 'Walkie-Talkie' : 'Voice is off in the dashboard'}>
        <svg className="sprite" viewBox="0 0 24 23" shapeRendering="crispEdges" aria-hidden>
          <path fill="#261334" d="M5 6h1V0h4v6h4V4h4v2h2v14h-2v3H6v-2H4V7h1Z"/>
          <path fill="#82e0ce" d="M6 8h12v12H6Z"/>
          <path fill="#437581" d="M6 18h12v3H6Z"/>
          <path fill="#382043" d="M8 10h8v5H8Zm0 6h5v1H8zm0 2h5v1H8z"/>
          <path fill="#fff4ba" d="M9 11h6v2H9zM7 1h1v5H7Z"/>
          <path fill="#ff6b91" d="M14 16h3v3h-3Z"/>
          <path fill="#ffdc95" d="M12 1h2v2h-2zm3-1h2v1h-2zm2 1h2v2h-2Z"/>
        </svg>
        <span>Walkie<span className="paws-full">-Talkie</span></span>
      </button>
    </nav>
  )
}
