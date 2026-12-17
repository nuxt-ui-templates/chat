<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const { loggedIn, openInPopup } = useUserSession()
const { renameChat, deleteChat } = useChatActions()

const route = useRoute()

// One model for both states of the sidebar: expanded on desktop, the menu on mobile
const sidebarOpen = useState('sidebar-open', () => true)
const searchOpen = ref(false)

// Same breakpoint as `USidebar`, the menu closes on navigation but the desktop sidebar stays
const isDesktop = () => window.matchMedia('(min-width: 64rem)').matches

function closeMenu() {
  if (!isDesktop()) {
    sidebarOpen.value = false
  }
}

watch(() => route.fullPath, closeMenu)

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

  closeMenu()
})

const { groups } = useChats(chats)

const items = computed(() => groups.value?.flatMap((group) => {
  return [{
    label: group.label,
    type: 'label' as const
  }, ...group.items.map(item => ({
    ...item,
    slot: 'chat' as const,
    icon: undefined,
    class: item.label === 'Untitled' ? 'text-muted' : ''
  }))]
}))

function getChatActions(item: { id: string, label: string }): DropdownMenuItem[][] {
  return [[
    {
      label: 'Rename',
      icon: 'i-lucide-pencil',
      onSelect: () => renameChat(item.id, item.label === 'Untitled' ? '' : item.label)
    }
  ], [
    {
      label: 'Delete',
      icon: 'i-lucide-trash',
      color: 'error' as const,
      onSelect: () => deleteChat(item.id)
    }
  ]]
}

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
    <USidebar
      v-model:open="sidebarOpen"
      collapsible="icon"
      variant="inset"
      class="dark:[--ui-bg-elevated:var(--ui-color-neutral-900)]"
    >
      <template #header="{ state, close }">
        <NuxtLink
          v-if="state === 'expanded'"
          to="/"
          class="flex items-end gap-0.5 outline-primary/25 focus-visible:outline-3 rounded-md"
        >
          <Logo class="h-8 w-auto shrink-0" />
          <span class="text-xl font-bold text-highlighted">Chat</span>
        </NuxtLink>

        <UButton
          :icon="state === 'expanded' ? 'i-lucide-panel-left-close' : 'i-lucide-panel-left-open'"
          color="neutral"
          variant="ghost"
          aria-label="Toggle sidebar"
          class="ms-auto hidden lg:flex"
          @click="sidebarOpen = !sidebarOpen"
        />

        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          aria-label="Close menu"
          class="ms-auto lg:hidden"
          @click="close"
        />
      </template>

      <template #default="{ state }">
        <UNavigationMenu
          :items="[{
            label: 'New chat',
            to: '/',
            kbds: ['meta', 'o'],
            icon: 'i-lucide-circle-plus'
          }, {
            label: 'Search',
            icon: 'i-lucide-search',
            kbds: ['meta', 'k'],
            onSelect: () => {
              searchOpen = true
            }
          }]"
          :collapsed="state === 'collapsed'"
          orientation="vertical"
        >
          <template #item-trailing="{ item }">
            <div v-if="item.kbds?.length" class="flex items-center gap-px opacity-0 group-hover:opacity-100 transition-opacity">
              <UKbd
                v-for="kbd in item.kbds"
                :key="kbd"
                :value="kbd"
                size="sm"
                variant="soft"
                class="bg-accented/50"
              />
            </div>
          </template>
        </UNavigationMenu>

        <UNavigationMenu
          v-if="state === 'expanded'"
          :items="items"
          orientation="vertical"
          :ui="{
            link: 'overflow-hidden pr-7.5',
            linkTrailing: 'translate-x-full group-hover:translate-x-0 group-has-data-[state=open]:translate-x-0 transition-transform ms-0 absolute inset-e-px'
          }"
        >
          <template #chat-trailing="{ item }">
            <UDropdownMenu
              :items="getChatActions(item as { id: string, label: string })"
              :content="{ align: 'end' }"
            >
              <UButton
                as="div"
                icon="i-lucide-ellipsis"
                color="neutral"
                variant="link"
                size="sm"
                class="rounded-[5px] hover:bg-accented/50 focus-visible:bg-accented/50 data-[state=open]:bg-accented/50"
                aria-label="Chat actions"
                tabindex="-1"
                @click.stop.prevent
              />
            </UDropdownMenu>
          </template>
        </UNavigationMenu>
      </template>

      <template #footer="{ state }">
        <UserMenu v-if="loggedIn" :collapsed="state === 'collapsed'" />
        <UButton
          v-else
          :label="state === 'collapsed' ? '' : 'Login with GitHub'"
          icon="i-simple-icons-github"
          color="neutral"
          variant="ghost"
          class="w-full"
          @click="openInPopup('/auth/github')"
        />
      </template>
    </USidebar>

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

    <div class="flex-1 flex m-4 lg:ms-0 rounded-lg ring ring-default bg-default/75 shadow-sm min-w-0 overflow-hidden">
      <slot />
    </div>
  </div>
</template>
