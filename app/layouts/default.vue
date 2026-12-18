<script setup lang="ts">
const { loggedIn } = useUserSession()

const searchOpen = useState('search-open', () => false)

const { data: chats, refresh: refreshChats } = await useFetch('/api/chats', {
  key: 'chats',
  transform: data => data.map(chat => ({
    id: chat.id,
    label: chat.title || 'Untitled',
    to: `/chat/${chat.id}`,
    icon: 'i-lucide-message-circle',
    createdAt: chat.createdAt
  }))
})

onNuxtReady(async () => {
  const first10 = (chats.value || []).slice(0, 10)
  for (const chat of first10) {
    // prefetch the chat and let the browser cache it
    await $fetch(`/api/chats/${chat.id}`)
  }
})

watch(loggedIn, () => {
  refreshChats()
})

defineShortcuts({
  meta_o: () => {
    navigateTo('/')
  },
  meta_k: {
    usingInput: true,
    handler: () => {
      searchOpen.value = !searchOpen.value
    }
  }
})
</script>

<template>
  <div class="flex h-svh overflow-hidden">
    <AppSidebar />

    <div class="flex-1 flex m-4 lg:ms-0 rounded-lg ring ring-default bg-default/75 shadow-sm min-w-0 overflow-hidden">
      <slot />
    </div>

    <AppSearch />
  </div>
</template>
