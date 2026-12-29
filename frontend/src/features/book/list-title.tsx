export function ListTitle({ count = 0, unit, children }: { count?: number; unit: string; children: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4">
      <h1 className="text-3xl font-bold">{children}</h1>
      {count > 0 && (
        <p className="text-muted-foreground">
          <span className="text-xl font-bold text-foreground tabular-nums">{count}</span> {unit}
        </p>
      )}
    </div>
  )
}
