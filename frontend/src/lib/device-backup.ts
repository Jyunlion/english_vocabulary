import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { readBackup } from '@/lib/backup-file'
import { studyDay } from '@/lib/kept-today'

const cacheName = 'device-backup'
const key = '/device-backup'
const daysBetween = 7
const dayMs = 24 * 60 * 60 * 1000

let timesForgotten = 0

export function useDeviceBackup(isReady: boolean) {
  useQuery({
    queryKey: ['device-backup', 'renewed', studyDay()],
    queryFn: renewDeviceBackup,
    enabled: isReady,
    staleTime: Infinity,
    retry: false,
  })
}

export function useSavedBackup() {
  return useQuery({ queryKey: ['device-backup'], queryFn: deviceBackup, networkMode: 'always' })
}

export function useLastingStorage(isWanted: boolean) {
  useEffect(() => {
    if (isWanted && 'storage' in navigator && 'persist' in navigator.storage) void navigator.storage.persist().catch(() => undefined)
  }, [isWanted])
}

export async function deviceBackup() {
  if (!('caches' in window)) return null
  const saved = await caches.match(key, { cacheName })
  return saved ? readBackup(new File([await saved.text()], 'device-backup.json')) : null
}

export async function renewDeviceBackup() {
  if (!('caches' in window)) return false
  const askedBefore = timesForgotten
  const last = await deviceBackup()
  if (last && Date.now() - last.createdAt.getTime() < daysBetween * dayMs) return false
  const text = JSON.stringify(await api('/backup?automatic=true'))
  const next = await readBackup(new File([text], 'device-backup.json'))
  if (askedBefore !== timesForgotten || !next || next.learnedCount < (last?.learnedCount ?? 0)) return false
  const cache = await caches.open(cacheName)
  await cache.put(key, new Response(text))
  return true
}

export async function forgetDeviceBackup() {
  timesForgotten += 1
  if ('caches' in window) await caches.delete(cacheName)
}
