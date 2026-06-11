<script lang="ts">
  import { page } from '$app/stores';
</script>

<svelte:head>
  <title>${title}</title>
</svelte:head>

<div class="flex min-h-[calc(100vh-80px)] flex-col items-center justify-center p-8">
  <div class="text-center mb-12">
    <h1 class="text-4xl font-bold mb-4">Welcome to ${title}</h1>
    <p class="text-muted-foreground">Generated with AutoDeployBase</p>
  </div>

  <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-center">
${entityLinks || '    <p class="text-muted-foreground col-span-full">No entities configured yet.</p>'}
  </div>
</div>
