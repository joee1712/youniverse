import { useState } from 'react'
import { Fish, Droplets, Heart, Gamepad2, Check, Pencil, LockKeyhole, Cat } from 'lucide-react'
import { collars, happiness, mood, prices, toys, type Care, type Pet } from './pet-model'
import type { Intent } from '../together/model'
import css from './daily.module.css'

export function Accessory({ choice, pose = 'sit' }: { choice: number; pose?: string }) {
  if (!choice) return null
  return (
    <svg
      className={css.charm}
      data-pose={pose}
      viewBox="0 0 40 22"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {choice === 3 ? (
        <>
          <path fill="#d64672" d="M1 3h38v5H1Z" />
          <path stroke="#642d43" strokeWidth="2" fill="#ffca52" d="M14 6h12v3h2v8h-3v3H15v-3h-3V9h2Z" />
          <path d="M16 9h4v3h-4Z" fill="#fff2b0" />
          <path fill="#7c3930" d="M19 15h2v5h-2Z" />
        </>
      ) : (
        <>
          <path
            fill={choice === 1 ? '#ff6f9c' : '#68cbeb'}
            stroke="#632747"
            strokeWidth="2"
            d="M3 2h6v2h5v3h12V4h5V2h6v18h-6v-2h-5v-3H14v3H9v2H3Z"
          />
          <path fill="#ffe398" stroke="#843b53" strokeWidth="2" d="M16 6h8v10h-8Z" />
          <path fill="#fff3d4" d="M6 5h3v3H6zm24 2h4v2h-4z" />
        </>
      )}
    </svg>
  )
}
function Toy({ id }: { id: number }) {
  return (
    <svg
      viewBox="0 0 40 36"
      width="38"
      height="35"
      aria-hidden="true"
      stroke="#592847"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      {id === 0 ? (
        <>
          <path d="M17 29Q30 35 39 26" fill="none" />
          <circle cx="16" cy="18" r="13" fill="#f8839d" />
          <path d="M9 8q12 6 17 18M5 13q10 5 16 16M7 27l7-8m2-7 6-5" fill="none" stroke="#b13764" />
        </>
      ) : id === 1 ? (
        <>
          <path d="M29 19Q43 13 35 6" fill="none" />
          <path fill="#c69cde" d="M3 23Q22-3 32 18Q35 31 3 26Z" />
          <circle cx="18" cy="12" r="5" fill="#ffc5cf" />
          <circle cx="11" cy="21" r="1" />
        </>
      ) : (
        <>
          <path d="M37 33 18 6Q6 1 8 16" fill="none" />
          <path fill="#fac762" d="m8 10 3 6 7 1-5 5 1 7-6-3-6 3 1-7-2-5 5-1z" />
        </>
      )}
    </svg>
  )
}

const verbs = { feed: 'fed', water: 'gave water to', play: 'played with' }
export function PetBook({
  pet,
  me,
  today,
  nick,
  preview,
  send,
}: {
  pet: Pet
  me: string
  today: string
  nick: (name: string) => string
  preview: boolean
  send: (event: Intent) => Promise<boolean>
}) {
  const [editing, edit] = useState(false),
    [draft, type] = useState(''),
    [busy, wait] = useState(false),
    [notice, tell] = useState(''),
    [beat, animate] = useState(0)
  const name = pet.name || 'Our little cat'
  const can = !preview && !busy
  async function act(event: Intent, success: string) {
    if (!can) return
    wait(true)
    tell('')
    try {
      if (await send(event)) {
        tell(success)
        animate((n) => n + 1)
        edit(false)
      } else tell('Couldn’t save. Check the latest changes and try again.')
    } finally {
      wait(false)
    }
  }
  function care(action: Care) {
    const earned = pet.rewardDay === today && pet.earned.includes(me + ':' + action)
    void act(
      { kind: 'care', action },
      (action === 'play' ? 'Playtime!' : action === 'feed' ? 'Yum!' : 'Fresh water!') +
        (earned ? '' : ' +1 heart'),
    )
  }
  return (
    <div className={css.col}>
      <div className={css.habitat}>
        <div className={css.line}>
          <span className={css.mood}>{mood(pet)}</span>
          <span className={css.coins}>
            <Heart size={15} fill="currentColor" /> {pet.hearts}
          </span>
        </div>
        <div className={css.carpet} />
        <div className={css.portrait} key={beat}>
          <Accessory choice={pet.accessory} />
          {beat > 0 && <b className={css.love}>♥</b>}
        </div>
        <span className={css.toy} key={'toy' + beat}>
          <Toy id={pet.toy} />
        </span>
      </div>
      {editing ? (
        <form
          className={css.line}
          onSubmit={(e) => {
            e.preventDefault()
            void act({ kind: 'petName', name: draft.trim() }, 'Name saved.')
          }}
        >
          <input
            aria-label="Pet name"
            required
            maxLength={24}
            value={draft}
            autoFocus
            dir="auto"
            placeholder="Choose a name"
            onChange={(e) => type(e.target.value)}
          />
          <button type="button" className="under" onClick={() => edit(false)}>
            Cancel
          </button>
          <button className="tab selected" disabled={!draft.trim() || !can}>
            Save
          </button>
        </form>
      ) : (
        <button
          className={css.petname}
          disabled={!can}
          onClick={() => {
            type(pet.name)
            edit(true)
          }}
        >
          <Cat size={18} />
          <b dir="auto">{pet.name || 'Name our cat'}</b>
          <Pencil size={14} />
        </button>
      )}
      <div className={css.meters}>
        {[
          ['Food', pet.food],
          ['Water', pet.water],
          ['Fun', pet.joy],
          ['Happiness', happiness(pet)],
        ].map(([label, v]) => (
          <div key={label}>
            <span>{label}</span>
            <div>
              <i style={{ width: v + '%' }} />
            </div>
            <strong>{v}%</strong>
          </div>
        ))}
      </div>
      <div className={css.care}>
        <button disabled={!can} onClick={() => care('feed')}>
          <Fish />
          Feed
        </button>
        <button disabled={!can} onClick={() => care('water')}>
          <Droplets />
          Water
        </button>
        <button disabled={!can} onClick={() => care('play')}>
          <Gamepad2 />
          Play
        </button>
      </div>
      <small role="status">
        {preview
          ? 'Open the published room to care for your pet.'
          : busy
            ? 'Saving…'
            : notice ||
              (pet.last
                ? nick(pet.last.by) + ' ' + verbs[pet.last.action] + ' ' + name + '.'
                : 'Care for your cat together.')}
      </small>
      <div className={css.shelf}>
        <strong>Accessories</strong>
        <div className={css.line}>
          {collars.map((label, i) => (
            <button
              key={label}
              className={'tab ' + (pet.accessory === i ? 'selected' : '')}
              aria-pressed={pet.accessory === i}
              disabled={!can}
              onClick={() => act({ kind: 'collar', choice: i }, 'Outfit saved.')}
            >
              {label}
            </button>
          ))}
        </div>
        <strong>Toy shop</strong>
        <div className={css.care}>
          {toys.map((label, i) => {
            const owned = pet.owned.includes(i)
            return (
              <button
                key={label}
                aria-pressed={pet.toy === i}
                disabled={!can || (!owned && pet.hearts < prices[i])}
                onClick={() => act({ kind: 'toy', choice: i }, owned ? 'Toy selected.' : 'New toy unlocked!')}
              >
                <Toy id={i} />
                {label}
                <small>
                  {owned ? (
                    pet.toy === i ? (
                      <>
                        <Check size={12} /> In use
                      </>
                    ) : (
                      'Use'
                    )
                  ) : (
                    <>
                      <LockKeyhole size={11} /> {prices[i]} ♥
                    </>
                  )}
                </small>
              </button>
            )
          })}
        </div>
        <small>
          Each of you earns one heart for the first feed, drink and play each day. Spend shared hearts on toys.
        </small>
      </div>
    </div>
  )
}
