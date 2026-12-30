const seeds = [0xdeadbeef, 0x41c6ce57]
const primes = [2654435761, 1597334677]

export function textHash(text: string) {
  return seeds.map((seed, index) => mixed(text, seed, primes[index]).toString(16).padStart(8, '0')).join('')
}

function mixed(text: string, seed: number, prime: number) {
  let hash = seed
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), prime)
  return Math.imul(hash ^ (hash >>> 16), prime) >>> 0
}
