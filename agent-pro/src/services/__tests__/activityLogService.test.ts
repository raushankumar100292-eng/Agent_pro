import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../db'
import { ActivityLogService } from '../activityLogService'

function resetDb() {
  db.exec('DELETE FROM activity_log;')
}

describe('ActivityLogService', () => {
  beforeEach(resetDb)

  it('returns an empty array when nothing has been logged', () => {
    expect(ActivityLogService.recent()).toEqual([])
  })

  it('records type, message, and agentId', () => {
    ActivityLogService.log({ type: 'task_executed', message: 'ran a prompt', agentId: 'Bot123' })
    const [entry] = ActivityLogService.recent()
    expect(entry).toMatchObject({ type: 'task_executed', message: 'ran a prompt', agentId: 'Bot123' })
    expect(entry.createdAt).toBeTruthy()
  })

  it('defaults agentId to null when not provided', () => {
    ActivityLogService.log({ type: 'connector_error', message: 'oops' })
    const [entry] = ActivityLogService.recent()
    expect(entry.agentId).toBeNull()
  })

  it('returns entries most-recent-first', () => {
    ActivityLogService.log({ type: 'task_executed', message: 'first' })
    ActivityLogService.log({ type: 'task_executed', message: 'second' })
    const entries = ActivityLogService.recent()
    expect(entries[0].message).toBe('second')
    expect(entries[1].message).toBe('first')
  })

  it('respects the limit parameter', () => {
    for (let i = 0; i < 5; i++) {
      ActivityLogService.log({ type: 'task_executed', message: `entry ${i}` })
    }
    expect(ActivityLogService.recent(2)).toHaveLength(2)
  })
})
