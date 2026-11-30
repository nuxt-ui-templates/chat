import { createError, defineEventHandler, getRouterParam, readValidatedBody } from 'nuxt/server'
import type { UIMessage } from 'ai'
import { convertToModelMessages, createUIMessageStream, createUIMessageStreamResponse, generateText, isStepCount, smoothStream, streamText, toUIMessageStream } from 'ai'
import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import type { AnthropicLanguageModelOptions } from '@ai-sdk/anthropic'
import { anthropic } from '@ai-sdk/anthropic'
import type { GoogleLanguageModelOptions } from '@ai-sdk/google'
import { google } from '@ai-sdk/google'
import type { OpenAILanguageModelResponsesOptions } from '@ai-sdk/openai'
import { openai } from '@ai-sdk/openai'
import { checkBotId } from 'botid/server'

defineRouteMeta({
  openAPI: {
    description: 'Chat with AI.',
    tags: ['ai']
  }
})

export default defineEventHandler(async (event) => {
  // BotID only runs on Vercel, it needs the deployment's OIDC token
  const { isBot } = process.env.VERCEL ? await checkBotId() : { isBot: false }
  if (isBot) {
    throw createError({ status: 403, statusText: 'Forbidden' })
  }

  const session = await getUserSession(event)

  const id = getRouterParam(event, 'id', { decode: true })!

  const { model, messages, webSearch, reasoning } = await readValidatedBody(event, z.object({
    model: z.string().refine(value => MODELS.some(m => m.value === value), {
      message: 'Invalid model'
    }),
    messages: z.array(z.custom<UIMessage>()),
    webSearch: z.boolean().default(true),
    reasoning: z.boolean().default(true)
  }))

  const chat = await db.query.chats.findFirst({
    where: () => and(
      eq(schema.chats.id, id),
      eq(schema.chats.userId, session.user?.id || session.id)
    ),
    with: {
      messages: true
    }
  })
  if (!chat) {
    throw createError({ status: 404, statusText: 'Chat not found' })
  }

  if (!chat.title) {
    const { text: title } = await generateText({
      model: 'google/gemini-3.5-flash-lite',
      instructions: `You are a title generator for a chat:
          - Generate a short title based on the first user's message
          - The title should be less than 30 characters long
          - The title should be a summary of the user's message
          - Do not use quotes (' or ") or colons (:) or any other punctuation
          - Do not use markdown, just plain text`,
      prompt: JSON.stringify(messages[0])
    })

    await db.update(schema.chats).set({ title }).where(eq(schema.chats.id, id))
  }

  const lastMessage = messages[messages.length - 1]
  if (lastMessage?.role === 'user' && messages.length > 1) {
    const { id: messageId, parts } = await userMessageSchema.parseAsync(lastMessage).catch(() => {
      throw createError({ status: 400, statusText: 'Invalid message' })
    })

    const [saved] = await db.insert(schema.messages).values({
      id: messageId,
      chatId: id,
      role: 'user',
      parts
    }).onConflictDoUpdate({
      target: schema.messages.id,
      set: { parts },
      // Only edit a message of this chat
      setWhere: eq(schema.messages.chatId, id)
    }).returning({ id: schema.messages.id })

    if (!saved) {
      throw createError({ status: 409, statusText: 'Message belongs to another chat' })
    }
  }

  // Web search is a provider-defined tool, each provider has its own
  const webSearchTool = webSearch
    ? model.startsWith('anthropic/')
      ? anthropic.tools.webSearch_20250305()
      : model.startsWith('openai/')
        ? openai.tools.webSearch()
        : model.startsWith('google/')
          ? google.tools.googleSearch({})
          : undefined
    : undefined

  const webSearchInstructions = webSearchTool
    ? `**WEB SEARCH:**
- You have access to a web search tool to find current, up-to-date information
- Only use it when the user explicitly asks about recent events, real-time data, or current facts
- Do NOT search proactively — rely on your knowledge first
- Cite your sources when providing information from web search results

`
    : ''

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const result = streamText({
        abortSignal: event.req.signal,
        model,
        instructions: `You are a knowledgeable and helpful AI assistant. ${session.user?.username ? `The user's name is ${session.user.username}.` : ''} Your goal is to provide clear, accurate, and well-structured responses.

**FORMATTING RULES (CRITICAL):**
- ABSOLUTELY NO MARKDOWN HEADINGS: Never use #, ##, ###, ####, #####, or ######
- NO underline-style headings with === or ---
- Use **bold text** for emphasis and section labels instead
- Examples:
  * Instead of "## Usage", write "**Usage:**" or just "Here's how to use it:"
  * Instead of "# Complete Guide", write "**Complete Guide**" or start directly with content
- Start all responses with content, never with a heading

${webSearchInstructions}**RESPONSE QUALITY:**
- Be concise yet comprehensive
- Use examples when helpful
- Break down complex topics into digestible parts
- Maintain a friendly, professional tone`,
        messages: await convertToModelMessages(messages),
        tools: {
          chart: chartTool,
          weather: weatherTool,
          ...(webSearchTool && { web_search: webSearchTool })
        },
        providerOptions: {
          anthropic: {
            thinking: reasoning
              ? { type: 'adaptive', display: 'summarized' }
              : { type: 'disabled' }
          } satisfies AnthropicLanguageModelOptions,
          google: {
            // Gemini 3 always thinks, the toggle only controls whether the thoughts are shown
            thinkingConfig: {
              includeThoughts: reasoning,
              thinkingLevel: 'low'
            }
          } satisfies GoogleLanguageModelOptions,
          openai: {
            reasoningEffort: reasoning ? 'low' : 'none',
            ...(reasoning && { reasoningSummary: 'detailed' })
          } satisfies OpenAILanguageModelResponsesOptions
        },
        stopWhen: isStepCount(5),
        experimental_transform: smoothStream()
      })

      if (!chat.title) {
        writer.write({
          type: 'data-chat-title',
          data: { message: 'Generating title...' },
          transient: true
        })
      }

      writer.merge(toUIMessageStream({
        stream: result.stream,
        sendSources: true,
        sendReasoning: reasoning
      }))
    },
    onEnd: async ({ messages }) => {
      await db.insert(schema.messages).values(messages.map(message => ({
        id: message.id,
        chatId: chat.id,
        role: message.role as 'user' | 'assistant',
        parts: message.parts
      }))).onConflictDoNothing()
    }
  })

  return createUIMessageStreamResponse({
    stream
  })
})
