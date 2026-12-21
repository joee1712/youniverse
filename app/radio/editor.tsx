import { type ReactNode, useState } from 'react'
import { station, player, playlistId, validPlaylist, type Station } from './shared'
import { source } from '../play/shared'
export function MoviePreview({ src, poster }: { src: string; poster: string }) {
  try {
    if (src.startsWith('https://')) {
      const film = source(src)
      if (film.kind === 'youtube')
        return (
          <iframe
            title="معاينة يوتيوب"
            style={{ width: '100%', aspectRatio: '16/9', border: 0, borderRadius: 12 }}
            loading="lazy"
            src={'https://www.youtube-nocookie.com/embed/' + film.src}
            allowFullScreen
          />
        )
    }
  } catch {
    return <small>راجع رابط الفيديو. حط لينك يوتيوب لفيديو واحد أو ملف فيديو مباشر.</small>
  }
  return <video key={src} controls preload="none" className="mediaY" poster={poster} src={src} />
}
type Props = {
  value?: Station
  save: (s: Station) => void
  upload: (add: (src: string) => void) => ReactNode
}
export function RadioEditor({ value, save, upload }: Props) {
  const s = value ?? station
  const [preview, show] = useState(false)
  function change(p: Partial<Station>) {
    save({ ...s, ...p })
  }
  const add = (src: string) =>
    change({ tracks: [...s.tracks, { name: 'مقطوعة ' + (s.tracks.length + 1), src }] })
  const update = (i: number, p: Partial<Station['tracks'][number]>) =>
    change({ tracks: s.tracks.map((t, n) => (i === n ? { ...t, ...p } : t)) })
  const swap = (a: number, b: number) => {
    const tracks = [...s.tracks]
    ;[tracks[a], tracks[b]] = [tracks[b], tracks[a]]
    change({ tracks })
  }
  const url = player(s.playlist)
  return (
    <>
      <section className="edCard edStack">
        <h3>بلاي ليست أنغامي</h3>
        <label className="edField">
          الاسم الظاهر
          <input
            dir="auto"
            maxLength={70}
            value={s.title}
            onChange={(e) => change({ title: e.target.value })}
          />
        </label>
        <label className="edField">
          رابط البلاي ليست
          <input
            dir="ltr"
            type="url"
            maxLength={2048}
            value={s.playlist}
            onChange={(e) => {
              const v = e.target.value.trim(),
                id = playlistId(v)
              change({ playlist: id ? 'https://play.anghami.com/playlist/' + id : v })
            }}
          />
        </label>
        {!validPlaylist(s.playlist) ? (
          <p role="alert">حط رابط بلاي ليست من أنغامي أو سيب الخانة فاضية.</p>
        ) : url ? (
          <>
            <button className="edOutline" onClick={() => show(!preview)}>
              {preview ? 'إغلاق المعاينة' : 'معاينة المشغّل'}
            </button>
            {preview && (
              <iframe
                title="معاينة أنغامي"
                src={url}
                style={{ width: '100%', height: 390, border: 0, borderRadius: 12 }}
              />
            )}
          </>
        ) : (
          <p>
            الرابط المختصر يفتح التطبيق. عشان المشغّل يظهر هنا حط رابط فيه play.anghami.com/playlist ورقم
            القائمة.
          </p>
        )}
        <p>
          كل واحد بيسجّل في أنغامي من جهازه. التشغيل من أنغامي مستقل على كل جهاز. المزامنة بتشتغل مع الملفات
          اللي تحت.
        </p>
      </section>
      <section className="edCard edStack">
        <h3>اسمعوا سوا · Listen</h3>
        <p>
          ارفع ملفات صوتية عندك حق مشاركتها أو ضيف روابط HTTPS مباشرة. لو القائمة فاضية هتقدروا تشغّلوا موسيقى
          الأوضة سوا.
        </p>
        {s.tracks.map((t, i) => (
          <section className="edStack" style={{ borderTop: '1px solid #e2cdd2', paddingTop: 14 }} key={i}>
            <label className="edField">
              اسم المقطوعة {i + 1}
              <input
                value={t.name}
                dir="auto"
                maxLength={140}
                onChange={(e) => update(i, { name: e.target.value })}
              />
            </label>
            <label className="edField">
              رابط الصوت
              <input
                dir="ltr"
                value={t.src}
                maxLength={2048}
                onChange={(e) => update(i, { src: e.target.value.trim() })}
              />
            </label>
            {t.src && <audio controls preload="none" style={{ width: '100%' }} src={t.src} />}
            <div className="edActions">
              <button className="edOutline" disabled={!i} onClick={() => swap(i, i - 1)}>
                لفوق
              </button>
              <button
                className="edOutline"
                disabled={i === s.tracks.length - 1}
                onClick={() => swap(i, i + 1)}
              >
                لتحت
              </button>
              <button
                className="edOutline"
                onClick={() => change({ tracks: s.tracks.filter((_, n) => i !== n) })}
              >
                إزالة من القائمة
              </button>
            </div>
          </section>
        ))}
        {s.tracks.length < 40 && (
          <div className="edActions">
            {upload(add)}
            <button className="edOutline" onClick={() => add('')}>
              إضافة رابط مباشر
            </button>
          </div>
        )}
      </section>
      <section className="edCard edStack">
        <h3>Walkie-Talkie</h3>
        <label>
          <input type="checkbox" checked={s.voice} onChange={(e) => change({ voice: e.target.checked })} />{' '}
          إتاحة الكلام المباشر بين الحسابين
        </label>
        <label className="edField">
          أقصى مدة للضغطة الواحدة
          <select value={s.seconds} onChange={(e) => change({ seconds: Number(e.target.value) })}>
            {[10, 20, 30, 45, 60].map((v) => (
              <option key={v} value={v}>
                {v} ثانية
              </option>
            ))}
          </select>
        </label>
        <p>كل واحد بيدي إذن الميكروفون بنفسه. الصوت بيتنقل لحظيًا من غير تسجيل.</p>
      </section>
    </>
  )
}
