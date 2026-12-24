const examSecondsPerQuestion = 45

function inWords(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return [minutes > 0 && `${minutes} 分`, (seconds % 60 > 0 || minutes === 0) && `${seconds % 60} 秒`].filter(Boolean).join(' ')
}

export function TimeSpent({ seconds = 0, count, unit, isEasy = false }: { seconds?: number; count: number; unit: string; isEasy?: boolean }) {
  if (seconds < count) return null
  return (
    <p className="mt-3 text-lg">
      看文章和作答花了 {inWords(seconds)}，平均一{unit} {inWords(Math.round(seconds / count))}。{!isEasy && `多益閱讀平均一題有 ${examSecondsPerQuestion} 秒。`}
    </p>
  )
}
