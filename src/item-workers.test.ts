import { collect, type Cli } from './sources'
import { ItemWorkers } from './item-workers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { launchLines, workerLaunch } from './launch'
import { visibleRows, type Row } from './model'

const item: Row = {
  id:'item:b:1', source:'Bot Item', title:'Example', origin:'Bot', ref:'1', bot:'b', state:'working', at:1,
  launch:{agent:'claude'}, workers:[{ref:'ctx_two',latestOf:'ctx_one'},{ref:'ctx_one'},{ref:'ctx_three'}]
}
const worker = (ref:string, model:string, bot = 'b'): Row => ({
  ...item, id:'worker:' + bot + ':' + ref, source:'Bot ワーカー', bot, ref, workers:undefined,
  launch:{agent:'codex', model, effort:'high'}
})

test('Itemに紐づく各起動を親Botから分け、再試行前後をIDで識別する', async () => {
  const linked = new ItemWorkers()
  const target = {...item}
  await linked.attach(async (...args) => {
    const id = args[3]
    const model = {ctx_one:'A',ctx_two:'B',ctx_three:'C'}[id]
    return {dispatch:{id},worker:{startOptions:{launch:{effective:{agent:'codex',model,effort:'high'}}}}}
  }, [target])
  const rows = visibleRows([worker('ctx_one','A'),target,worker('ctx_three','C'),worker('ctx_two','B'),worker('ctx_other','D')])
  assert.deepEqual(rows.map(row => row.ref), ['1','ctx_other'])
  assert.deepEqual(launchLines(rows[0], 'ja'), [
    'Bot · エージェント claude',
    'ワーカー ctx_two（最新、初回 ctx_one） · エージェント codex · モデル B · 推論レベル high',
    'ワーカー ctx_one · エージェント codex · モデル A · 推論レベル high',
    'ワーカー ctx_three · エージェント codex · モデル C · 推論レベル high'
  ])
  assert.equal(item.workers?.[0].launch, undefined)
})

test('別Bot・取得失敗・欠落した再試行に以前の値を引き継がない', async () => {
  const target = {...item}
  await new ItemWorkers().attach(async (...args) => {
    if (args[3] === 'ctx_three') throw new Error('unavailable')
    return {dispatch:{id:'ctx_one'},worker:{startOptions:{launch:{effective:{agent:'codex',model:'A',effort:'high'}}}}}
  }, [target])
  const rows = visibleRows([target,worker('ctx_one','A'),worker('ctx_two','B','other'),worker('ctx_three','C')])
  assert.deepEqual(rows.map(row => row.ref), ['1','ctx_two'])
  assert.deepEqual(launchLines(rows[0], 'en'), [
    'Bot · Agent claude','Worker ctx_two (latest for ctx_one) · Unavailable',
    'Worker ctx_one · Agent codex · Model A · Effort high','Worker ctx_three · Unavailable'
  ])
})

test('起動記録に存在しない項目は既定と断定しない', () => {
  assert.deepEqual(workerLaunch({worker:{startOptions:{launch:{effective:{agent:'codex',model:'A'}}}}}),
    {agent:'codex',model:'A'})
})


test('work listに残らない中間の起動をたどり、再試行・重複リンクを一度だけ表示する', async () => {
  const calls: string[] = []
  const run: Cli = async (...args) => {
    switch (args.slice(0,3).join(' ')) {
      case 'bot list': return {bots:[{id:'b',agent:'claude'}],unreachable:[]}
      case 'bot item list': return {botId:'b',items:[{uid:'i',updatedAt:100,links:[
        {kind:'dispatch',ref:'ctx_first',latest:'ctx_last'}, {kind:'dispatch',ref:'ctx_first'}
      ]}]}
      case 'bot work list': return {items:[{dispatchId:'ctx_last',state:'working'}]}
      case 'orchestration worker-list --full': return {workers:[{dispatchId:'ctx_last',projection:{evidence:{lastObservedAt:100}}}]}
      case 'orchestration worker-show --dispatch': {
        const id = args[3]
        calls.push(id)
        const dispatch = id === 'ctx_last' ? {id,followUpOf:'ctx_middle'} :
          id === 'ctx_middle' ? {id,retryOfDispatchId:'ctx_first'} : {id}
        return {dispatch,worker:{startOptions:{launch:{effective:{agent:'codex',model:id,effort:'medium'}}}}}
      }
      default: return {agents:[],terminals:[],chats:[]}
    }
  }
  const rows = visibleRows((await collect(run,()=>101)).batches.flatMap(batch => batch.rows))
  assert.deepEqual(calls, ['ctx_last','ctx_middle','ctx_first'])
  assert.deepEqual(rows.map(row=>row.ref), ['i'])
  assert.deepEqual(rows[0].workers?.map(w=>[w.ref,w.launch?.model]), calls.map(id=>[id,id]))
})

test('一覧と詳細では起動IDと値だけを表示し、読み上げと検索には項目名を残す', () => {
  const fallback = { en:'default', ja:'既定' }
  const row = {...item, workers:[
    {ref:'ctx_two', latestOf:'ctx_one', launch:{agent:'codex', model:'gpt-6.3-astra', effort:'medium'}},
    {ref:'ctx_one', launch:{agent:'codex', model:fallback, effort:fallback}},
    {ref:'ctx_three'}
  ]}
  assert.deepEqual(launchLines(row, 'ja', 'compact'), [
    'Bot · claude', 'ctx_two（最新、初回 ctx_one） · codex / gpt-6.3-astra / medium',
    'ctx_one · codex / 既定 / 既定', 'ctx_three · 取得不能'
  ])
  assert.deepEqual(launchLines(row, 'en', 'compact'), [
    'Bot · claude', 'ctx_two (latest for ctx_one) · codex / gpt-6.3-astra / medium',
    'ctx_one · codex / default / default', 'ctx_three · Unavailable'
  ])
  assert.equal(launchLines(row, 'ja')[2], 'ワーカー ctx_one · エージェント codex · モデル 既定 · 推論レベル 既定')
  assert.deepEqual(launchLines({...item, workers:undefined}, 'en', 'compact'), ['claude'])
})
