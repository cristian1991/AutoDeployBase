<script lang="ts">
  import SearchBox from './SearchBox.svelte';
  import SearchResults from './SearchResults.svelte';

  export let isOpen = false;
  export let index = 'default';
  export let placeholder = 'Search...';

  let loading = false;
  let page = 0;
  let results: any = null;

  async function handleSearch(event: CustomEvent<string>) {
    const query = event.detail;
    if (!query.trim()) {
      results = null;
      return;
    }

    loading = true;
    try {
      const params = new URLSearchParams({ q: query, index, page: String(page) });
      const response = await fetch(`/api/search?${params.toString()}`);
      results = await response.json();
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      loading = false;
    }
  }
</script>

{#if isOpen}
  <div class="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
    <div class="relative w-full max-w-xl bg-background border border-border rounded-xl shadow-lg">
      <div class="p-4 border-b border-border">
        <SearchBox {placeholder} {handleSearch} on:search={handleSearch} autoFocus={true} />
      </div>
      <div class="p-4 max-h-[60vh] overflow-y-auto">
        {#if loading}
          <div class="text-center py-8 text-muted-foreground">Searching...</div>
        {:else}
          <SearchResults {results} />
        {/if}
      </div>
    </div>
  </div>
{/if}
