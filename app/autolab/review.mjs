// Progress stores a short, independent review record. Reviewing must never
// replace a lesson grade or interrupt an active lesson.
import { accepts, lessons } from './curriculum.mjs'

export const mastered = (result) => result?.pass && !result.hints && !result.misses

export function recommendations(p) {
  const weak = lessons.filter((l) => p.results[l.title] && !mastered(p.results[l.title]))
  if (weak.length) return weak
  const newLessons = lessons.filter((l) => !p.results[l.title])
  if (newLessons.length) return newLessons.slice(0, 2)
  // Outside the retained history counts as older than any recorded attempt.
  const age = (l) => p.history.findIndex((r) => r.title === l.title)
  const rank = (l) => (age(l) < 0 ? p.history.length : age(l))
  return [...lessons].sort((a, b) => rank(b) - rank(a)).slice(0, 2)
}

function validItems(items, catalog) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= 3 &&
    items.every(
      (item) =>
        catalog.some((p) => p.id === item?.id) &&
        Array.isArray(item.choices) &&
        item.choices.length === 3 &&
        item.choices.includes(item.id) &&
        item.choices.every((id) => catalog.some((p) => p.id === id)) &&
        (item.located === undefined || typeof item.located === 'boolean') &&
        (item.answered === undefined || typeof item.answered === 'boolean'),
    )
  )
}
export function currentRound(p, catalog) {
  const r = p.round
  return r &&
    Number.isFinite(r.start) &&
    (r.until === null || Number.isFinite(r.until)) &&
    validItems(r.items, catalog) &&
    r.items.some((item) => item.answered === undefined)
    ? r
    : null
}
export function reviews(p, catalog) {
  if (!Array.isArray(p.reviews)) return []
  return p.reviews
    .slice(0, 20)
    .filter((r) => Number.isFinite(r?.elapsed) && validItems(r.items, catalog))
}
export function score(items) {
  return items.reduce((n, item) => n + Number(!!item.located) + Number(!!item.answered), 0)
}

export function reviewTargets(p) {
  const candidates = new Map()
  for (const lesson of lessons) {
    const result = p.results[lesson.title]
    if (!result) continue
    for (const id of lesson.ids) {
      if (!candidates.has(id) || !mastered(result)) candidates.set(id, mastered(result) ? 2 : 1)
    }
  }
  const prior = Array.isArray(p.reviews) ? p.reviews.slice(0, 20) : []
  // Process newest attempts first. Repeat missed targets, then try new
  // targets before returning to those already recalled independently.
  const ranks = new Map()
  for (const [age, r] of prior.entries()) {
    if (!Array.isArray(r?.items)) continue
    for (const item of r.items) {
      if (candidates.has(item?.id) && !ranks.has(item.id))
        ranks.set(item.id, item.located && item.answered ? 3 + prior.length - age : 0)
    }
  }
  const rank = (id) => ranks.get(id) ?? candidates.get(id)
  return [...candidates.keys()].sort((a, b) => rank(a) - rank(b)).slice(0, 3)
}

export function startRound(p, catalog, timed, now) {
  if (currentRound(p, catalog)) return false
  const items = []
  for (const id of reviewTargets(p)) {
    const part = catalog.find((obj) => obj.id === id)
    if (!part) continue
    // Prefer distractors in the same system. Several cylinders have
    // identical descriptions, so compare the visible text before sampling.
    const options = catalog
      .filter((obj) => obj.id !== id)
      .sort((a, b) => Number(b.system === part.system) - Number(a.system === part.system))
    const seen = new Set([part.description]),
      choices = []
    for (const other of options) {
      if (seen.has(other.description)) continue
      seen.add(other.description)
      choices.push(other.id)
      if (choices.length === 2) break
    }
    if (choices.length !== 2) continue
    choices.splice((now + items.length) % 3, 0, id)
    items.push({ id, choices })
  }
  if (!items.length) return false
  p.round = { start: now, until: timed ? now + 30000 * items.length : null, items }
  return true
}

export function playRound(p, catalog, action, value, now) {
  const round = currentRound(p, catalog)
  if (!round) return false
  const { start, until, items } = round
  const expired = until !== null && now >= until
  const item = items.find((i) => i.answered === undefined)
  if (!expired && action !== 'finish') {
    if (action === 'locate' && item.located === undefined && catalog.some((obj) => obj.id === value)) {
      item.located = accepts(item.id, value)
    } else if (action === 'function' && item.located !== undefined && item.choices.includes(value)) {
      item.answered = item.id === value
    } else return false
    if (items.some((i) => i.answered === undefined)) return true
  }
  const elapsed = Math.max(0, (expired ? until : now) - start)
  const result = { items, timed: until !== null, expired, elapsed }
  p.reviews = [result, ...reviews(p, catalog)].slice(0, 20)
  delete p.round
  return true
}
