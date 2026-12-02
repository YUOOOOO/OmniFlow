import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PanelRegistry } from '../src/core/surfaces/registry.ts'

function fixture() {
  const registry = new PanelRegistry()
  const target = { workspaceId: 'project-a', canvasId: 'canvas-a', instanceId: 'panel-a' }
  let revision = 3, executions = 0
  const unregister = registry.register({
    id: 'test.panel', title: 'Test panel', version: 1, component: {}, modes: ['floating', 'canvas'],
    minSize: { width: 200, height: 100 }, serializeView: () => ({ tab: 'test' }), restoreView: () => ({}),
    actions: [
      { id: 'move', title: 'Move', effect: 'view', requiresApproval: false, reversible: true, validate: p => Number.isFinite(p.x) },
      { id: 'edit', title: 'Edit', effect: 'content', requiresApproval: true, reversible: true, validate: p => typeof p.text === 'string' },
    ],
  })
  const detach = registry.attach('test.panel', {
    target, revision: () => revision,
    read: () => ({ title: 'Test panel', revision, summary: 'Read-only summary' }),
    execute: () => { executions++; revision++; return { revision, summary: 'Updated test fixture' } },
  })
  return { registry, target, unregister, detach, executions: () => executions }
}
test('read is scoped to the exact project, canvas and instance', async () => {
  const f = fixture()
  assert.equal((await f.registry.read(f.target)).revision, 3)
  for (const changed of [{ workspaceId: 'other' }, { canvasId: 'other' }, { instanceId: 'other' }]) {
    await assert.rejects(f.registry.read({ ...f.target, ...changed }))
  }
  await assert.rejects(f.registry.read({ ...f.target, limit: 100000 }))
})
test('stale reads cannot overwrite a changed panel', async () => {
  const f = fixture()
  await assert.rejects(f.registry.execute({ ...f.target, action: 'move', expectedRevision: 2, parameters: { x: 2 } }, { approved: true, readOnly: false }))
  assert.equal(f.executions(), 0)
})
test('content actions require both write access and approval', async () => {
  const f = fixture(), request = { ...f.target, action: 'edit', expectedRevision: 3, parameters: { text: 'new' } }
  await assert.rejects(f.registry.execute(request, { approved: true, readOnly: true }))
  await assert.rejects(f.registry.execute(request, { approved: false, readOnly: false }))
  assert.equal(f.executions(), 0)
  assert.equal((await f.registry.execute(request, { approved: true, readOnly: false })).revision, 4)
  await assert.rejects(f.registry.execute(request, { approved: true, readOnly: false }))
})
test('view actions validate parameters and support cancellation', async () => {
  const f = fixture(), request = { ...f.target, action: 'move', expectedRevision: 3, parameters: { x: 2 } }
  await assert.rejects(f.registry.execute({ ...request, parameters: { x: 'invalid' } }, { approved: false, readOnly: true }))
  await assert.rejects(f.registry.execute({ ...request, signal: AbortSignal.abort() }, { approved: true, readOnly: false }), { name: 'AbortError' })
  assert.equal(f.executions(), 0)
  assert.equal((await f.registry.execute(request, { approved: false, readOnly: true })).revision, 4)
})
test('registration lifecycle prevents duplicate mounts and live type removal', async () => {
  const f = fixture()
  assert.throws(() => f.registry.attach('test.panel', { target: f.target, revision: () => 0, read: () => ({}), execute: () => ({}) }))
  assert.throws(f.unregister)
  f.detach()
  await assert.rejects(f.registry.read(f.target))
  f.unregister()
  assert.equal(f.registry.list().length, 0)
})
