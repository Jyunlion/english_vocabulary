export type BackupFile = { file: File; createdAt: Date; learnedCount: number }

type Content = { createdAt: string; cards: { lastReviewedOn: string | null }[] }

export async function readBackup(file: File): Promise<BackupFile | null> {
  try {
    const content = JSON.parse(await file.text()) as Content
    const createdAt = new Date(content.createdAt)
    if (Number.isNaN(createdAt.getTime())) return null
    return { file, createdAt, learnedCount: content.cards.filter((card) => card.lastReviewedOn !== null).length }
  } catch {
    return null
  }
}
