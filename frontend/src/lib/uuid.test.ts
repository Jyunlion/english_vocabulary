import { expect, test } from 'vitest'
import { createUUID } from './uuid'

test('creates unique version 4 ids', () => {
  const ids = Array.from({ length: 100 }, createUUID)
  expect(new Set(ids).size).toBe(100)
  for (const id of ids) expect(id).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
})
