export function isOldBrowser() {
  return !('toSorted' in Array.prototype) || !understandsLookbehind()
}

function understandsLookbehind() {
  try {
    return new RegExp('(?<!a)b').test('b')
  } catch {
    return false
  }
}
