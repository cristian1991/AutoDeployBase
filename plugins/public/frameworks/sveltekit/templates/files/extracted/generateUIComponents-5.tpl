<script lang="ts">
  let { class: className = '', children } = $props();
</script>

<h3 class="text-2xl font-semibold leading-none tracking-tight {className}">
  {@render children?.()}
</h3>
