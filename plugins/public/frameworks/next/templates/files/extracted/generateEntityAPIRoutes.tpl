import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const items = await prisma.${nameLower}.findMany({
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(items)
  } catch (error) {
    console.error('Error fetching ${plural}:', error)
    return NextResponse.json({ error: 'Failed to fetch ${plural}' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const item = await prisma.${nameLower}.create({
      data: body,
    })
    return NextResponse.json(item, { status: 201 })
  } catch (error) {
    console.error('Error creating ${nameLower}:', error)
    return NextResponse.json({ error: 'Failed to create ${nameLower}' }, { status: 500 })
  }
}
