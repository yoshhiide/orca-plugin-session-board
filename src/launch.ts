import { copy, display, type Copy, type Language } from './language'
import type { Launch, Row } from './model'

type Data = Record<string, unknown>
// Local readers: sources.ts imports this module, so it cannot import theirs.
const isRecord = (value: unknown): value is Data => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const record = (value: unknown): Data => isRecord(value) ? value : {}
const text = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 120) : ''
const fallback = copy('default', '既定')
const labels: Record<keyof Launch, Copy> = {
  agent: copy('Agent', 'エージェント'), model: copy('Model', 'モデル'), effort: copy('Effort', '推論レベル')
}

/**
 * What `orchestration worker-show --full` recorded for a worker's launch. A model or effort Orca
 * did not pin is the agent's own default. Orca names no agent for a terminal it adopted unless one
 * was requested: the effective agent is then a default, not evidence of what runs there.
 */
export function workerLaunch(detail: Data): Launch | undefined {
  const options = record(record(detail.worker).startOptions)
  const launch = record(options.launch)
  const requested = record(launch.requested)
  const effective = record(launch.effective)
  const agent = text(requested.agent) || text(options.agent) ||
    (text(record(options.mode).mode) === 'terminal' ? '' : text(effective.agent))
  if (!agent) return undefined
  const pinned = (key: 'model' | 'effort'): Copy | undefined => {
    const recorded = effective[key] === undefined ? requested[key] : effective[key]
    return text(effective[key]) || text(requested[key]) || (recorded === null ? fallback : undefined)
  }
  const model = pinned('model')
  const effort = pinned('effort')
  return { agent, ...(model ? { model } : {}), ...(effort ? { effort } : {}) }
}

type Format = 'labelled' | 'compact'
export function launchParts(launch: Launch | undefined, locale: Language, format: Format = 'labelled'): string[] {
  if (!launch) return []
  const part = (key: keyof Launch, value: Copy | undefined): string[] => value === undefined ? [] :
    [(format === 'compact' ? '' : display(labels[key], locale) + ' ') + display(value, locale)]
  return [...part('agent', launch.agent), ...part('model', launch.model), ...part('effort', launch.effort)]
}

export function launchLines(row: Row, locale: Language, format: Format = 'labelled'): string[] {
  const valuesFor = (launch?: Launch) => launchParts(launch, locale, format).join(format === 'compact' ? ' / ' : ' · ')
  const parent = valuesFor(row.launch)
  const lines = parent ? [row.workers?.length ? 'Bot · ' + parent : parent] : []
  for (const {ref, latestOf, launch} of row.workers ?? []) {
    const worker = format === 'compact' ? ref : (locale === 'ja' ? 'ワーカー ' : 'Worker ') + ref
    const relation = !latestOf ? '' : locale === 'ja' ? '（最新、初回 ' + latestOf + '）' : ' (latest for ' + latestOf + ')'
    const values = valuesFor(launch) || (locale === 'ja' ? '取得不能' : 'Unavailable')
    lines.push(worker + relation + ' · ' + values)
  }
  return lines
}
