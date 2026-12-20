export interface IUniverse {
  name: string
  isProcessingInProgress: boolean
  lastProcessedTime: number
  // engine processing lock (see universeRepository.acquireProcessingLock)
  processingLockId?: string | null
  processingLockExpiresAt?: number | null
}
