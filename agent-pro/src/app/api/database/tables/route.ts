import { NextResponse } from 'next/server'
import { DatabaseInspectorService } from '@/services/databaseInspectorService'

export const runtime = 'nodejs'

export async function GET() {
  return NextResponse.json({ tables: DatabaseInspectorService.listTables() })
}
