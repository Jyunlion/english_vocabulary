const cell = '-mr-px -mb-px border'

function Cells({ count, className }: { count: number; className: string }) {
  return Array.from({ length: count }, (_, index) => <div key={index} className={`${cell} ${className}`} />)
}

export function ToolsFrame() {
  return (
    <div aria-hidden className="mb-6 grid grid-cols-2 pr-px pb-px sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
      <Cells count={4} className="min-h-16" />
    </div>
  )
}

export function MapFrame() {
  return (
    <div aria-hidden>
      <div className="mb-6 lg:mb-8 lg:flex">
        <div className="grid flex-[3] grid-cols-[repeat(auto-fit,minmax(2.875rem,1fr))] pr-px pb-px">
          <Cells count={6} className="min-h-12" />
        </div>
        <div className="min-h-12 bg-primary lg:flex-[2]" />
      </div>
      <div className="mb-8">
        <p className="mb-3 text-xl font-bold">Part 1</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] pr-px pb-px">
          <Cells count={6} className="min-h-13" />
          <div className="col-span-full min-h-60" />
        </div>
      </div>
      {[2, 3, 4, 5].map((part) => (
        <div key={part} className="mb-3 flex min-h-12 items-center border px-2.5 text-xl font-bold nth-last-2:mb-8 lg:hidden">
          Part {part}
        </div>
      ))}
      <div className="mb-8 hidden lg:block">
        <p className="mb-3 text-xl font-bold">Part 2</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] pr-px pb-px">
          <Cells count={24} className="min-h-13" />
        </div>
      </div>
    </div>
  )
}

export function BookFrame() {
  return (
    <div className="flex flex-col lg:flex-col-reverse">
      <MapFrame />
      <ToolsFrame />
    </div>
  )
}
