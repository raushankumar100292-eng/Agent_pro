import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../../db'
import { TaskContextService } from '../TaskContextService'

function reset() {
  db.exec('DELETE FROM task_messages;')
}

describe('TaskContextService', () => {
  beforeEach(reset)

  it('stores and returns turns oldest-first', () => {
    TaskContextService.appendMessage('tsk_A', 'agt_1', 'user', 'hello')
    TaskContextService.appendMessage('tsk_A', 'agt_1', 'assistant', 'hi there')
    const msgs = TaskContextService.getMessages('tsk_A')
    expect(msgs.map((m) => [m.role, m.content])).toEqual([
      ['user', 'hello'],
      ['assistant', 'hi there'],
    ])
  })

  it('isolates turns by task id', () => {
    TaskContextService.appendMessage('tsk_A', null, 'user', 'a1')
    TaskContextService.appendMessage('tsk_B', null, 'user', 'b1')
    expect(TaskContextService.count('tsk_A')).toBe(1)
    expect(TaskContextService.count('tsk_B')).toBe(1)
    expect(TaskContextService.getMessages('tsk_A')[0].content).toBe('a1')
  })

  it('buildPrompt returns the bare prompt when there is no history', () => {
    expect(TaskContextService.buildPrompt('tsk_new', 'What is 2+2?')).toBe('What is 2+2?')
  })

  it('buildPrompt replays prior turns before the new message', () => {
    TaskContextService.appendMessage('tsk_C', 'agt_1', 'user', 'My name is Bob')
    TaskContextService.appendMessage('tsk_C', 'agt_1', 'assistant', 'Nice to meet you, Bob')
    const built = TaskContextService.buildPrompt('tsk_C', 'What is my name?')
    expect(built).toContain('User: My name is Bob')
    expect(built).toContain('Assistant: Nice to meet you, Bob')
    expect(built).toContain('User: What is my name?')
    // new message comes last
    expect(built.lastIndexOf('User: What is my name?')).toBeGreaterThan(built.indexOf('Assistant: Nice to meet you, Bob'))
  })

  it('clear removes a task history', () => {
    TaskContextService.appendMessage('tsk_D', null, 'user', 'x')
    expect(TaskContextService.clear('tsk_D')).toBe(1)
    expect(TaskContextService.count('tsk_D')).toBe(0)
  })
})
