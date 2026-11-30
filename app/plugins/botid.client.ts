import { initBotId } from 'botid/client/core'

// Vercel checks the requests that create a chat or reach the model come from a browser, see `server/api/chats/[id].post.ts`
export default defineNuxtPlugin({
  enforce: 'pre',
  setup() {
    initBotId({
      protect: [
        { path: '/api/chats', method: 'POST' },
        { path: '/api/chats/*', method: 'POST' }
      ]
    })
  }
})
