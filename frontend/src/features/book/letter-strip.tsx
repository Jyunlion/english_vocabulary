import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { cn } from '@/lib/utils'
import { currentLetter, letterId } from './affixes'
import { selected } from './selected'

const nearTop = 24

type LetterStripProps = { letters: string[]; available: string[] }

export function LetterStrip({ letters, available }: LetterStripProps) {
  const strip = useRef<HTMLElement>(null)
  const [current, jump] = useCurrentLetter(strip, available)

  useLayoutEffect(() => {
    const cell = strip.current?.querySelector<HTMLElement>('[aria-current]')
    if (cell && strip.current) strip.current.scrollLeft = cell.offsetLeft - (strip.current.clientWidth - cell.offsetWidth) / 2
  }, [current])

  return (
    <div className="sticky top-0 z-4 -mx-5 after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-14 after:bg-linear-to-l after:from-background after:to-transparent sm:mx-0 sm:after:hidden sideways:after:block">
      <nav ref={strip} aria-label="跳到字母" className="relative [scrollbar-width:none] overflow-x-auto bg-background px-5 sm:overflow-visible sm:px-0 sideways:overflow-x-auto">
        <ul className="mr-8 flex w-max sm:mr-0 sideways:mr-8 border-b-2 border-foreground sm:grid sm:w-auto sm:grid-cols-11 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none sideways:flex sideways:w-max">
          {letters.map((letter) => (
            <li key={letter}>
              <button
                type="button"
                disabled={!available.includes(letter)}
                aria-current={letter === current ? 'location' : undefined}
                className={cn(
                  'h-11 w-11 text-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:w-full sideways:w-11',
                  letter === current ? selected : 'hover:bg-muted disabled:bg-transparent disabled:font-normal disabled:text-border',
                )}
                onClick={() => jump(letter)}
              >
                {letter}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

function useCurrentLetter(strip: RefObject<HTMLElement | null>, available: string[]) {
  const [current, setCurrent] = useState(available[0])
  const jumped = useRef<{ letter: string; at: number } | null>(null)
  const shown = available.join('')

  useEffect(() => {
    let frame = 0
    function mark() {
      const edge = (strip.current?.getBoundingClientRect().bottom ?? 0) + nearTop
      const tops = [...shown].map((letter) => ({ letter, top: document.getElementById(letterId(letter))?.getBoundingClientRect().top ?? Infinity }))
      const isAtJump = jumped.current && shown.includes(jumped.current.letter) && Math.abs(jumped.current.at - window.scrollY) < 2
      if (!isAtJump) jumped.current = null
      setCurrent(jumped.current?.letter ?? currentLetter(tops, edge))
    }
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(mark)
    }
    mark()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [strip, shown])

  function jump(letter: string) {
    const heading = document.getElementById(letterId(letter))
    heading?.scrollIntoView({ block: 'start' })
    heading?.focus({ preventScroll: true })
    jumped.current = { letter, at: window.scrollY }
    setCurrent(letter)
  }

  return [current, jump] as const
}
