import { prisma } from '~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  if (method === 'GET') {
    try {
      const items = await prisma.${nameLower}.findMany({
        orderBy: { createdAt: 'desc' },
      })
      return items
    } catch (error) {
      console.error('Error fetching ${plural}:', error)
      throw createError({
        statusCode: 500,
        statusMessage: 'Failed to fetch ${plural}',
      })
    }
  }

  if (method === 'POST') {
    try {
      const body = await readBody(event)
      const item = await prisma.${nameLower}.create({
        data: body,
      })
      return item
    } catch (error) {
      console.error('Error creating ${nameLower}:', error)
      throw createError({
        statusCode: 500,
        statusMessage: 'Failed to create ${nameLower}',
      })
    }
  }

  throw createError({
    statusCode: 405,
    statusMessage: 'Method not allowed',
  })
})
