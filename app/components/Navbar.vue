<script setup lang="ts">
const sidebarOpen = useState('sidebar-open', () => true)
</script>

<template>
  <div class="absolute top-0 inset-x-0 z-10 h-(--ui-header-height) flex items-center justify-between gap-1.5 px-4 backdrop-blur-sm">
    <div class="flex items-center gap-1.5 min-w-0">
      <UButton
        icon="i-lucide-menu"
        color="neutral"
        variant="ghost"
        aria-label="Open menu"
        class="lg:hidden"
        @click="sidebarOpen = true"
      />

      <slot name="title" />
    </div>

    <div class="flex items-center shrink-0 gap-1.5">
      <slot />

      <UColorModeButton />

      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-circle-plus"
        to="/"
        class="lg:hidden"
        aria-label="New chat"
      />
    </div>
  </div>
</template>
