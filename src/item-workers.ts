import { workerLaunch } from './launch'
import type { Launch, LinkedWorker, Row } from './model'
import type { Cli } from './sources'

type Attempt = { launch?: Launch; previous?: string }

// Keep only launch metadata for one Bot refresh. Full worker-show responses can contain conversations.
export class ItemWorkers {
  private attempts = new Map<string, Attempt>()

  async read(run: Cli, ref: string) {
    this.attempts.set(ref, {})
    const detail = await run('orchestration', 'worker-show', '--dispatch', ref, '--full')
    const dispatch = detail.dispatch as Record<string, unknown> | undefined
    const worker = detail.worker as Record<string, unknown> | undefined
    if (dispatch?.id !== ref || (worker?.dispatchId != null && worker.dispatchId !== ref)) throw new Error('source_mismatch')
    const previous = dispatch.retryOfDispatchId ?? dispatch.followUpOf
    const launch = workerLaunch(detail)
    this.attempts.set(ref, {
      launch,
      previous: typeof previous === 'string' && /^ctx_[a-zA-Z0-9_-]+$/.test(previous) ? previous : undefined
    })
    return {detail, launch}
  }

  async attach(run: Cli, rows: Row[]) {
    for (const row of rows) {
      if (!row.workers?.length) continue
      const linked = new Map<string, LinkedWorker>()
      for (const link of row.workers) {
        let ref: string | undefined = link.ref
        // A link names the first and latest dispatch. work list may retain only the latest.
        while (ref && !linked.has(ref)) {
          if (!this.attempts.has(ref)) {
            try { await this.read(run, ref) }
            catch { /* Keep the ID visible even when this launch is unavailable. */ }
          }
          const attempt: Attempt = this.attempts.get(ref) ?? {}
          linked.set(ref, {ref, launch:attempt.launch, latestOf:ref === link.ref ? link.latestOf : undefined})
          ref = link.latestOf && ref !== link.latestOf ? attempt.previous : undefined
        }
      }
      row.workers = [...linked.values()]
    }
  }
}
