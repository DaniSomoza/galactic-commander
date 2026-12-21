import { model, Schema } from 'mongoose'
import { gzipSync, gunzipSync } from 'node:zlib'
import { Readable } from 'node:stream'
import type { BattleReport, PublicBattleReport, Volley } from '../../../domain/combat/resolveBattle'
import cleanBattleReportFields from '../../../domain/combat/cleanBattleReportFields'

const blockSize = 500
const reports = model<{ summary: PublicBattleReport; readers: number }>(
  'BattleReport',
  new Schema(
    {
      summary: { type: Schema.Types.Mixed, required: true },
      readers: { type: Number, required: true }
    },
    { minimize: false }
  )
)
const blockSchema = new Schema({
  reportId: { type: String, required: true },
  turn: { type: Number, required: true },
  offset: { type: Number, required: true },
  data: { type: Buffer, required: true }
})
blockSchema.index({ reportId: 1, turn: 1, offset: 1 }, { unique: true })
const blocks = model('BattleRound', blockSchema)

// Keep at most one turn uncompressed while the engine resolves a live battle.
export function battleArchive() {
  const chunks: { turn: number; offset: number; data: Buffer }[] = []
  return {
    record(turn: number, volleys: Volley[]) {
      for (let offset = 0; offset < volleys.length; offset += blockSize) {
        const data = gzipSync(JSON.stringify(volleys.slice(offset, offset + blockSize)), {
          level: 1
        })
        chunks.push({ turn, offset, data })
      }
    },
    async save(report: BattleReport, readers: number) {
      const summary = cleanBattleReportFields(report)
      const saved = await new reports({ summary, readers }).save()
      const reportId = String(saved._id)
      if (chunks.length) {
        await blocks.insertMany(
          chunks.map((chunk) => ({ ...chunk, reportId })),
          { ordered: true }
        )
      }
      return { reportId, planet: report.planet }
    }
  }
}

// Assemble one JSON response without materializing every impact in the API heap.
export async function openBattleReport(reportId: string) {
  const doc = await reports.findById(reportId).lean()
  if (!doc) {
    return null
  }
  return Readable.from(reportJSON(reportId, doc.summary))
}

async function* reportJSON(reportId: string, summary: PublicBattleReport) {
  if (!summary.result.rounds.some((round) => round.impacts > 0)) {
    yield JSON.stringify(summary)
    return
  }
  const { result, ...header } = summary
  const { rounds, ...outcome } = result
  yield '{"result":{"rounds":['
  const cursor = blocks.find({ reportId }).sort({ turn: 1, offset: 1 }).cursor({ batchSize: 16 })
  try {
    for (const [index, round] of rounds.entries()) {
      const stats = { ...round, volleys: undefined }
      if (index) {
        yield ','
      }
      yield '{"volleys":['
      let offset = 0
      while (offset < round.impacts) {
        const chunk = await cursor.next()
        if (!chunk || chunk.turn !== round.turn || chunk.offset !== offset) {
          throw new Error('Incomplete battle report')
        }
        if (offset) {
          yield ','
        }
        const json = gunzipSync(chunk.data)
        yield json.subarray(1, -1)
        offset += blockSize
      }
      yield '],' + JSON.stringify(stats).slice(1)
    }
  } finally {
    await cursor.close()
  }
  yield '],' + JSON.stringify(outcome).slice(1) + ',' + JSON.stringify(header).slice(1)
}

export async function releaseBattleReport(reportId: string) {
  const report = await reports
    .findByIdAndUpdate(reportId, { $inc: { readers: -1 } }, { returnDocument: 'after' })
    .select('readers')
  if (report?.readers === 0) {
    await blocks.deleteMany({ reportId })
    await reports.deleteOne({ _id: reportId })
  }
}
