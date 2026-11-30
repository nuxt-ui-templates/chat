import { createError, defineEventHandler, readValidatedBody } from 'nuxt/server'
import { db, schema } from 'hub:db'
import { z } from 'zod'
import { checkBotId } from 'botid/server'

export default defineEventHandler(async (event) => {
  // BotID only runs on Vercel, it needs the deployment's OIDC token
  const { isBot } = process.env.VERCEL ? await checkBotId() : { isBot: false }
  if (isBot) {
    throw createError({ status: 403, statusText: 'Forbidden' })
  }

  const session = await getUserSession(event)
  const { id, message } = await readValidatedBody(event, z.object({
    id: z.string(),
    message: userMessageSchema
  }))

  const [chat] = await db.insert(schema.chats).values({
    id,
    title: '',
    userId: session.user?.id || session.id
  }).returning()

  if (!chat) {
    throw createError({ status: 500, statusText: 'Failed to create chat' })
  }

  await db.insert(schema.messages).values({
    id: message.id,
    chatId: chat.id,
    role: 'user',
    parts: message.parts
  })

  return chat
})
