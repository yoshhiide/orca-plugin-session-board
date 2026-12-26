import assert from 'node:assert/strict'
import { test } from 'node:test'
import { launchParts, workerLaunch } from './launch'

const record = (startOptions: Record<string, unknown>) => ({ worker: { startOptions } })
const structured = { agent: 'codex', mode: { mode: 'structured' } }
const defaultModel = { en: 'default', ja: '既定' }

test('確定したモデルと推論レベルをワーカーの起動記録から取り出す', () => {
  const launch = { requested: { agent: 'codex', model: null, effort: null },
    effective: { agent: 'codex', model: 'gpt-6.2-sol', effort: 'medium' } }
  assert.deepEqual(workerLaunch(record({ ...structured, launch })), { agent: 'codex', model: 'gpt-6.2-sol', effort: 'medium' })
})

test('指定のなかったモデルと推論レベルはエージェントの既定として示す', () => {
  const launch = { requested: { agent: 'opencode', model: null, effort: null },
    effective: { agent: 'opencode', model: null, effort: null } }
  assert.deepEqual(workerLaunch(record({ ...structured, launch })), { agent: 'opencode', model: defaultModel, effort: defaultModel })
})

test('確定値のないときは要求値を使い、起動記録がなければAgentだけを載せる', () => {
  const requested = { agent: 'claude', model: 'claude-opus-5-6', effort: 'high' }
  assert.deepEqual(workerLaunch(record({ ...structured, launch: { requested } })), { agent: 'claude', model: 'claude-opus-5-6', effort: 'high' })
  assert.deepEqual(workerLaunch(record({ ...structured, launch: { requested: { agent: 'claude', model: 'opus', effort: null } } })),
    { agent: 'claude', model: 'opus', effort: defaultModel })
  assert.deepEqual(workerLaunch(record({ agent: 'claude', launch: { requested: { model: 'opus', effort: null } } })),
    { agent: 'claude', model: 'opus', effort: defaultModel })
  assert.deepEqual(workerLaunch(record(structured)), { agent: 'codex' })
  assert.equal(workerLaunch({ worker: null }), undefined)
  assert.equal(workerLaunch({}), undefined)
})

test('採用したターミナルで補完されたAgentは実行の証拠にならないため載せない', () => {
  const launch = { requested: { agent: null, model: null, effort: null }, effective: { agent: 'codex', model: null, effort: null } }
  assert.equal(workerLaunch(record({ agent: null, mode: { mode: 'terminal' }, launch })), undefined)
  assert.deepEqual(workerLaunch(record({ agent: 'claude', mode: { mode: 'terminal' }, launch: { ...launch, requested: { agent: 'claude', model: 'opus', effort: null } } })),
    { agent: 'claude', model: 'opus', effort: defaultModel })
  // ターミナルで起動した場合でも、OrcaがAgentを指定して起動したならその記録を使う
  assert.deepEqual(workerLaunch(record({ agent: null, mode: { mode: 'structured' }, launch })), { agent: 'codex', model: defaultModel, effort: defaultModel })
})

test('文字列でない値と空白は無視し、Agentが決まらなければモデルも載せない', () => {
  const launch = { effective: { agent: ' codex ', model: ['gpt-6.2-sol'], effort: { level: 'high' } } }
  assert.deepEqual(workerLaunch(record({ ...structured, launch })), { agent: 'codex', model: defaultModel, effort: defaultModel })
  assert.equal(workerLaunch(record({ agent: ' ', mode: { mode: 'terminal' }, launch: { requested: { agent: '', model: 'opus', effort: 'high' } } })), undefined)
  assert.equal(workerLaunch(record({ agent: 7, launch: { effective: { agent: false, model: 'opus', effort: 'high' } } })), undefined)
})

test('表示部分はAgent、モデル、推論レベルの順で、言語ごとのラベルを付ける', () => {
  const launch = { agent: 'codex', model: 'gpt-6.2-sol', effort: defaultModel }
  assert.deepEqual(launchParts(launch, 'en'), ['Agent codex', 'Model gpt-6.2-sol', 'Effort default'])
  assert.deepEqual(launchParts(launch, 'ja'), ['エージェント codex', 'モデル gpt-6.2-sol', '推論レベル 既定'])
  assert.deepEqual(launchParts({ agent: 'opencode' }, 'ja'), ['エージェント opencode'])
  assert.deepEqual(launchParts({ model: 'opus' }, 'en'), ['Model opus'])
  assert.deepEqual(launchParts(undefined, 'en'), [])
  assert.deepEqual(launchParts({}, 'en'), [])
})
