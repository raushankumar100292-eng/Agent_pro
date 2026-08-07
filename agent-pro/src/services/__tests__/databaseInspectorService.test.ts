import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../db'
import { DatabaseInspectorService } from '../databaseInspectorService'
import { AgentRegistryService } from '../agent-registry/AgentRegistryService'

function resetDb() {
  db.exec('DELETE FROM agents; DELETE FROM activity_log;')
}

describe('DatabaseInspectorService', () => {
  beforeEach(resetDb)

  describe('listTables', () => {
    it('lists the agents and activity_log tables with their row counts', () => {
      AgentRegistryService.register({ name: 'InspectBot' })
      const tables = DatabaseInspectorService.listTables()

      const names = tables.map((t) => t.name)
      expect(names).toContain('agents')
      expect(names).toContain('activity_log')

      const agents = tables.find((t) => t.name === 'agents')!
      expect(agents.rowCount).toBe(1)
    })

    it('never exposes internal sqlite_ tables', () => {
      const tables = DatabaseInspectorService.listTables()
      expect(tables.some((t) => t.name.startsWith('sqlite_'))).toBe(false)
    })
  })

  describe('getTable', () => {
    it('returns columns and rows for a known table', () => {
      AgentRegistryService.register({ name: 'RowBot' })
      const table = DatabaseInspectorService.getTable('agents')

      expect(table).not.toBeNull()
      expect(table!.columns.map((c) => c.name)).toEqual(
        expect.arrayContaining(['id', 'name', 'status', 'created_at'])
      )
      expect(table!.rows).toHaveLength(1)
      expect(table!.rows[0].name).toBe('RowBot')
      expect(table!.totalRows).toBe(1)
      expect(table!.limited).toBe(false)
    })

    it('marks the id column as the primary key', () => {
      const table = DatabaseInspectorService.getTable('agents')!
      const idColumn = table.columns.find((c) => c.name === 'id')!
      expect(idColumn.primaryKey).toBe(true)
    })

    it('returns null for a table name that does not exist', () => {
      expect(DatabaseInspectorService.getTable('not_a_real_table')).toBeNull()
    })

    it('rejects a malicious table name instead of executing it', () => {
      // Table-name whitelisting via listTables() must reject this before any
      // string interpolation into SQL happens.
      expect(DatabaseInspectorService.getTable('agents"; DROP TABLE agents; --')).toBeNull()

      // Prove the table is unharmed.
      expect(DatabaseInspectorService.listTables().some((t) => t.name === 'agents')).toBe(true)
    })
  })
})
