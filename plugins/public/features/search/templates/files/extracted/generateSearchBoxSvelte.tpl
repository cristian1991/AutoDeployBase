<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { onDestroy } from 'svelte';

  export let placeholder = 'Search...';
  export let debounceMs = 300;
  export let autoFocus = false;

  const dispatch = createEventDispatcher<{ search: string }>();

  let query = '';
  let timer: ReturnType<typeof setTimeout> | null = null;

  $: {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => dispatch('search', query), debounceMs);
  }

  function clearQuery() {
    query = '';
  }

  onDestroy(() => {
    if (timer) clearTimeout(timer);
  });
</script>

<div class="relative">
  <input
    bind:value={query}
    type="text"
    placeholder={placeholder}
    autofocus={autoFocus}
    class="w-full px-4 py-2 pl-10 border border-border rounded-lg bg-background text-foreground"
  />
  <button type="button" class="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" on:click={clearQuery}>
    Clear
  </button>
</div>
