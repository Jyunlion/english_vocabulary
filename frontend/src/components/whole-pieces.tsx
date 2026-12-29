export function WholePieces({ children }: { children: string }) {
  return children.split(/(?<=[，、])/).map((piece, index) => (
    <span key={index} className="inline-block">
      {piece}
    </span>
  ))
}
