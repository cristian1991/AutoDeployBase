<script lang="ts">
  let { class: className = '', children } = $props();
</script>

<div class="rounded-lg border bg-card text-card-foreground shadow-sm {className}">
  {@render children?.()}
</div>
