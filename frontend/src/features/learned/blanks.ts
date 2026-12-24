export function emptyPlaces(answers: unknown[]) {
  return answers.flatMap((answer, index) => (answer === null ? [index] : []))
}
