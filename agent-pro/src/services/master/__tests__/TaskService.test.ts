import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../../db'
import { TaskService } from '../TaskService'
import { TaskContextService } from '../TaskContextService'

function reset() {
  db.exec('DELETE FROM tasks; DELETE FROM task_messages;')
}

describe('TaskService', () => {
  beforeEach(reset)

  it('creates a task on first sight with a title seeded from the prompt', () => {
    const t = TaskService.ensureTask('tsk_1', 'agt_A', 'Create an SPL query for firewall logs')
    expect(t.status).toBe('active')
    expect(t.agentId).toBe('agt_A')
    expect(t.title).toBe('Create an SPL query for firewall logs')
    expect(TaskService.get('tsk_1')?.taskId).toBe('tsk_1')
  })

  it('does not duplicate a task; re-ensure bumps updated_at only', async () => {
    const a = TaskService.ensureTask('tsk_1', 'agt_A', 'first')
    await new Promise((r) => setTimeout(r, 5))
    const b = TaskService.ensureTask('tsk_1', 'agt_A', 'second (ignored)')
    expect(TaskService.list().length).toBe(1)
    expect(b.title).toBe('first') // title not overwritten
    expect(new Date(b.updatedAt).getTime()).toBeGreaterThanOrEqual(new Date(a.updatedAt).getTime())
  })

  it('lists an agent’s conversations, most-recently-updated first, with turn counts', async () => {
    TaskService.ensureTask('tsk_1', 'agt_A', 'one')
    TaskContextService.appendMessage('tsk_1', 'agt_A', 'user', 'hi')
    TaskContextService.appendMessage('tsk_1', 'agt_A', 'assistant', 'yo')
    await new Promise((r) => setTimeout(r, 5))
    TaskService.ensureTask('tsk_2', 'agt_A', 'two')
    TaskService.ensureTask('tsk_other', 'agt_B', 'other agent')

    const list = TaskService.list('agt_A')
    expect(list.map((t) => t.taskId)).toEqual(['tsk_2', 'tsk_1']) // tsk_2 updated later
    expect(list.find((t) => t.taskId === 'tsk_1')?.turns).toBe(2)
    expect(list.some((t) => t.taskId === 'tsk_other')).toBe(false) // scoped to agt_A
  })

  it('updates status', () => {
    TaskService.ensureTask('tsk_1', 'agt_A', 't')
    expect(TaskService.setStatus('tsk_1', 'closed')?.status).toBe('closed')
  })

  it('remove deletes the task and its transcript', () => {
    TaskService.ensureTask('tsk_1', 'agt_A', 't')
    TaskContextService.appendMessage('tsk_1', 'agt_A', 'user', 'hi')
    expect(TaskService.remove('tsk_1')).toBe(true)
    expect(TaskService.get('tsk_1')).toBeNull()
    expect(TaskContextService.count('tsk_1')).toBe(0)
  })
})
