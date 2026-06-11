<script lang="ts">
  import '../app.css';

  let { children } = $props();
</script>

<div class="min-h-screen bg-background">
  <header class="border-b bg-card">
    <div class="container mx-auto px-4 py-4">
      <nav class="flex items-center justify-between">
        <a href="/" class="text-xl font-bold text-foreground">
          ${title}
        </a>
        <div class="flex items-center gap-4">
          <!-- Navigation items -->
        </div>
      </nav>
    </div>
  </header>
  <main>
    {@render children()}
  </main>
</div>
