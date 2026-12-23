import type { Place } from '../content'
import type { World } from '../world'

export function memoryPhoto(place: Place, legacy: World['photos']) {
  if (!place.mapImage) return legacy.find((p) => p.file === place.photo)?.src
  const scope = place.id && place.id < 0 ? 'studio' : 'shared'
  return '/api/map-photo?scope=' + scope + '&id=' + encodeURIComponent(place.mapImage)
}
