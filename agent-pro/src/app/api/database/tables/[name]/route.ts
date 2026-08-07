import { NextResponse } from 'next/server'
import { DatabaseInspectorService } from '@/services/databaseInspectorService'

export const runtime = 'nodejs'

interface Params { params: Promise<{ name: string }> }

export async function GET(_req: Request, { params }: Params) {
  const { name } = await params
  const table = DatabaseInspectorService.getTable(name)
  if (!table) return NextResponse.json({ error: `Table "${name}" not found` }, { status: 404 })
  return NextResponse.json({ table })
}
