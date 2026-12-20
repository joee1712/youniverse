import { profiles } from './content'
const heart = [
  '..####..####..',
  '.#pppp##pppp#.',
  '#pwwppppppppr#',
  '#pwpppppppppr#',
  '#pppppppppprr#',
  '#ppppppppprrr#',
  '.#ppppppprrr#.',
  '..#ppppprrr#..',
  '...#ppprrr#...',
  '....#prrr#....',
  '.....#rr#.....',
  '......##......',
]
const mail = [
  '....................',
  '..################..',
  '.#wwwwwwwwwwwwwwww#.',
  '#wwwccccccccccccwww#',
  '#cswwwccccccccwwwsc#',
  '#ccsswwwccccwwwsscc#',
  '#cccssw#wwww#cssccc#',
  '#cccc#pp#ww#pp#cccc#',
  '#cccc#pppppppr#cccc#',
  '#cccs#rppppprr#sccc#',
  '#csscc#rppprr#ccssc#',
  '#swcccc#rprr#ccccws#',
  '#wwccccc#rr#cccccww#',
  '#wccccccc##cccccccw#',
  '.#ssssssssssssssss#.',
  '..################..',
]
const camera = [
  '.......######.......',
  '..###.#llllll#.###..',
  '.#rr##lwwwwwwl#yyy#.',
  '.##################.',
  '#wwwwwwwwwwwwwwwwww#',
  '#wwwwww######ww###w#',
  '#ppppp#llbbbl#p###p#',
  '#pppp#lb####bl#pppp#',
  '#prrr#b#nwvn#b#rrrp#',
  '#prrr#b#vvnn#b#rrrp#',
  '#prrr#b#nnnv#b#rrrp#',
  '#prrr#lb####bl#rrrp#',
  '#ppppp#lbbbbv#ppppp#',
  '#lwwwww######wwwwwl#',
  '.#llllllllllllllll#.',
  '..################..',
]
const mapArt = [
  '............####....',
  '...........#pppr#...',
  '.....##...#pwpppr#..',
  '...##wc##.#pp##pr#..',
  '.##ggwccy##pp##pr#..',
  '#cgggwycyw#rppprr##.',
  '#cgggwycywq#rprr#g#.',
  '#cyygwccywgg#rr#gg#.',
  '#ccqgwgggwggg##cgc#.',
  '#gcqqwgggwccyyycgc#.',
  '#ggcqwcgqwqccyyggc#.',
  '#cggcwqqqwgcccqqgc#.',
  '#ccgcwqgcwggggccqc#.',
  '#cgc##cgcwggg##ccc#.',
  '#c##..##cwcc#..##c#.',
  '##......####.....##.',
]
const face = [
  '....#######.....',
  '...#aaaaaaa##...',
  '..#aaaaaaaaaa#..',
  '.#aaahaaaaaaah#.',
  '.#aahccahccccah#',
  '.#ahccccccccch#.',
  '..#c###ccc###c#.',
  '.#cc#n#ccc#n#cc#',
  '.#sc###ccc###cs#',
  '..#cspccccpcsc#.',
  '...#ccc##cccc#..',
  '....##cccc##....',
  '...#vv####vv#...',
  '..#vvvvllvvvv#..',
]
const girl = [
  '.....######.....',
  '....#haaaah#....',
  '...#haaahaah##..',
  '..#haaahhhh#pp#.',
  '..#aahhccc#pppp#',
  '..#ahcccccc##p#.',
  '..#acnncccnnah#.',
  '.#hhcnccccncch#.',
  '.#ahcpscccspch#.',
  '.#ahcccc##ccch#.',
  '.#hahccccccchh#.',
  '.#ahhh#ccc#hah#.',
  '.#hh#pp###pp#h#.',
  '..##pppwwpppp##.',
]
const colors: Record<string, string> = {
  '#': '#351735',
  w: '#fff9e7',
  c: '#ffe1b8',
  s: '#eaa08d',
  r: '#d33762',
  p: '#ff7894',
  l: '#e6d6ff',
  b: '#8875aa',
  v: '#a597f4',
  n: '#392e61',
  q: '#68c4ce',
  y: '#fad075',
  g: '#91c688',
  a: '#613346',
  h: '#3d253d',
}
function lines(bitmap: string[], change = false) {
  return bitmap.map((row, y) =>
    Array.from(row, (c, x) =>
      c === '.' ? null : (
        <rect
          key={x + '-' + y}
          x={x}
          y={y}
          width="1"
          height="1"
          fill={change ? (c === 'r' ? colors.b : c === 'p' ? colors.v : colors[c]) : colors[c]}
        />
      ),
    ),
  )
}
export function Sprite({ name }: { name: string }) {
  const art =
    name === 'miss'
      ? mail
      : name === 'camera'
        ? camera
        : name === 'map'
          ? mapArt
          : name === profiles[0]
            ? face
            : name === profiles[1]
              ? girl
              : heart
  return (
    <svg
      aria-hidden="true"
      viewBox={name === 'sync' ? '0 0 23 17' : '0 0 ' + art[0].length + ' ' + art.length}
      shapeRendering="crispEdges"
      className="sprite"
    >
      {name === 'sync' ? (
        <>
          <g transform="translate(9 0)">{lines(heart, true)}</g>
          <g transform="translate(0 5)">{lines(heart)}</g>
        </>
      ) : (
        lines(art)
      )}
    </svg>
  )
}
// Small custom pixel wordmark
const glyph: Record<string, string[]> = {
  Y: ['1100011', '1100011', '0110110', '0011100', '0011100', '0011100', '0011100'],
  o: ['000000', '000000', '011110', '110011', '110011', '110011', '011110'],
  u: ['000000', '000000', '110011', '110011', '110011', '110011', '011111'],
  n: ['000000', '000000', '111110', '110011', '110011', '110011', '110011'],
  i: ['11', '00', '11', '11', '11', '11', '11'],
  v: ['000000', '000000', '110011', '110011', '110011', '011110', '001100'],
  e: ['000000', '000000', '011110', '110011', '111111', '110000', '011111'],
  r: ['00000', '00000', '11011', '11100', '11000', '11000', '11000'],
  s: ['000000', '000000', '011111', '110000', '011110', '000011', '111110'],
}
let advance = 0
const word = Array.from('Youniverse', (c) => {
  let off = advance
  advance += glyph[c][0].length + 1
  return glyph[c]
    .map((r, i) =>
      Array.from(r, (d, j) => (d === '1' ? 'M' + (j + off) + ' ' + i + 'h1v1h-1Z' : '')).join(''),
    )
    .join('')
}).join('')
export function Logo() {
  return (
    <svg viewBox={`-1 -1 ${advance + 1} 10`} className="logo" role="img" aria-label="Youniverse">
      <path d={word} stroke="#301833" strokeWidth=".98" fill="#301833" transform="translate(0 .65)" />
      <path d={word} stroke="#301833" strokeWidth=".99" fill="#301833" />
      <path d={word} fill="#fff1cf" />
    </svg>
  )
}
export function Spark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" shapeRendering="crispEdges">
      <path
        d="M10 2h4v6h2v2h6v4h-6v2h-2v6h-4v-6H8v-2H2v-4h6V8h2Z"
        stroke="#663048"
        strokeWidth="3"
        fill="#ffa654"
      />
      <path d="M11 2h2v6h2v3h7v2h-7v3h-2v6h-2v-6H9v-3H2v-2h7V8h2Z" fill="#fffacf" />
      <path d="M22 0h2v3h3v2h-3v3h-2V5h-3V3h3zM19 19h2v3h3v2h-3v3h-2v-3h-3v-2h3z" fill="#fff9bb" />
    </svg>
  )
}
