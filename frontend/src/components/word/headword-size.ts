import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { widestRunEms } from './headword-width'

export type HeadwordSize = 'front' | 'fitted'

const largest: Record<HeadwordSize, string> = {
  front: '[--largest:min(6rem,12dvh)] sm:[--largest:min(6.5rem,12dvh)] sideways:[--largest:3rem]',
  fitted: '[--largest:min(13vw,4rem)] sideways:[--largest:1.875rem]',
}

export function fittingHeadword(headword: string, size: HeadwordSize) {
  return {
    style: { '--ems': widestRunEms(headword) } as CSSProperties,
    className: cn('text-[clamp(1.125rem,calc(100cqi/var(--ems)),var(--largest))] leading-none font-bold wrap-anywhere', largest[size], headword.includes(' ') ? 'hyphens-manual' : 'hyphens-auto'),
  }
}
