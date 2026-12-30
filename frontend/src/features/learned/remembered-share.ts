import type { Learned } from './api'

const enoughReviews = 20

export function rememberedShare({ reviewed, remembered }: Learned['recall']) {
  return reviewed >= enoughReviews ? Math.round((remembered / reviewed) * 100) : null
}
