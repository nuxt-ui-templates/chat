<script setup lang="ts">
const sidebarOpen = useState('sidebar-open', () => true)
</script>

<template>
  <UDashboardNavbar
    :toggle="false"
    class="absolute top-0 inset-x-0 border-b-0 z-10 backdrop-blur-sm sm:px-4"
    :ui="{ left: 'min-w-0' }"
  >
    <template #left>
      <UButton
        icon="i-lucide-menu"
        color="neutral"
        variant="ghost"
        aria-label="Open menu"
        class="lg:hidden"
        @click="sidebarOpen = true"
      />

      <slot name="title" />
    </template>

    <template #right>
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
    </template>
  </UDashboardNavbar>
</template>
