<template>
  <div class="min-h-screen bg-background">
    <header class="border-b bg-card">
      <div class="container mx-auto px-4 py-4">
        <nav class="flex items-center justify-between">
          <NuxtLink to="/" class="text-xl font-bold text-foreground">
            ${title}
          </NuxtLink>
          <div class="flex items-center gap-4">
            <slot name="nav" />
          </div>
        </nav>
      </div>
    </header>
    <main>
      <slot />
    </main>
  </div>
</template>
