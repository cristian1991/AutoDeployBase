import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const item = await prisma.${nameLower}.findUnique({
      where: { id },
    })
    if (!item) {
      return NextResponse.json({ error: '${name} not found' }, { status: 404 })
    }
    return NextResponse.json(item)
  } catch (error) {
    console.error('Error fetching ${nameLower}:', error)
    return NextResponse.json({ error: 'Failed to fetch ${nameLower}' }, { status: 500 })
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    const body = await request.json()
    const item = await prisma.${nameLower}.update({
      where: { id },
      data: body,
    })
    return NextResponse.json(item)
  } catch (error) {
    console.error('Error updating ${nameLower}:', error)
    return NextResponse.json({ error: 'Failed to update ${nameLower}' }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params
    await prisma.${nameLower}.delete({
      where: { id },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting ${nameLower}:', error)
    return NextResponse.json({ error: 'Failed to delete ${nameLower}' }, { status: 500 })
  }
}
