<script setup lang="ts">
import type { UIChat } from '../composables/useChats'

const { data: chats } = useNuxtData<UIChat[]>('chats')
const { groups } = useChats(chats)

const searchOpen = useState('search-open', () => false)
</script>

<template>
  <UModal v-model:open="searchOpen" title="Search chats" :ui="{ content: 'sm:max-w-3xl h-full sm:h-112' }">
    <template #content>
      <UCommandPalette
        placeholder="Search chats..."
        close
        :groups="[{
          id: 'links',
          items: [{
            label: 'New chat',
            to: '/',
            icon: 'i-lucide-circle-plus',
            kbds: ['meta', 'o']
          }]
        }, ...groups]"
        @update:model-value="searchOpen = false"
        @update:open="searchOpen = $event"
      />
    </template>
  </UModal>
</template>
