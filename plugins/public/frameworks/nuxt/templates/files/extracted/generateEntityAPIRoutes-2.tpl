import { prisma } from '~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const method = getMethod(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({
      statusCode: 400,
      statusMessage: 'ID is required',
    })
  }

  if (method === 'GET') {
    try {
      const item = await prisma.${nameLower}.findUnique({
        where: { id },
      })
      if (!item) {
        throw createError({
          statusCode: 404,
          statusMessage: '${name} not found',
        })
      }
      return item
    } catch (error: any) {
      if (error.statusCode) throw error
      console.error('Error fetching ${nameLower}:', error)
      throw createError({
        statusCode: 500,
        statusMessage: 'Failed to fetch ${nameLower}',
      })
    }
  }

  if (method === 'PUT' || method === 'PATCH') {
    try {
      const body = await readBody(event)
      const item = await prisma.${nameLower}.update({
        where: { id },
        data: body,
      })
      return item
    } catch (error) {
      console.error('Error updating ${nameLower}:', error)
      throw createError({
        statusCode: 500,
        statusMessage: 'Failed to update ${nameLower}',
      })
    }
  }

  if (method === 'DELETE') {
    try {
      await prisma.${nameLower}.delete({
        where: { id },
      })
      return { success: true }
    } catch (error) {
      console.error('Error deleting ${nameLower}:', error)
      throw createError({
        statusCode: 500,
        statusMessage: 'Failed to delete ${nameLower}',
      })
    }
  }

  throw createError({
    statusCode: 405,
    statusMessage: 'Method not allowed',
  })
})
