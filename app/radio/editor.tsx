import { station, type Station } from './shared'
import { source } from '../play/shared'
export function MoviePreview({ src, poster }: { src: string; poster: string }) {
  try {
    if (src.startsWith('https://')) {
      const film = source(src)
      if (film.kind === 'youtube')
        return (
          <iframe
            title="معاينة يوتيوب"
            style={{ width: '100%', aspectRatio: '16/9', minHeight: 200, border: 0, borderRadius: 12 }}
            referrerPolicy="strict-origin-when-cross-origin"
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
}
export function RadioEditor({ value, save }: Props) {
  const s = value ?? station
  function change(p: Partial<Station>) {
    save({ ...s, ...p })
  }
  return (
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
  )
}
