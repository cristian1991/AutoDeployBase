<script lang="ts">
  let { class: className = '', children } = $props();
</script>

<div class="relative w-full overflow-auto">
  <table class="w-full caption-bottom text-sm {className}">
    {@render children?.()}
  </table>
</div>
