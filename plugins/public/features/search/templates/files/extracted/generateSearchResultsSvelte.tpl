<script lang="ts">
  export let results: {
    hits: any[];
    totalHits: number;
    page: number;
    totalPages: number;
    processingTimeMs: number;
  } | null = null;
  export let emptyMessage = 'No results found';

  function defaultLabel(hit: any) {
    return hit.title || hit.name || 'Untitled';
  }
</script>

{#if !results || results.hits.length === 0}
  <div class="text-center py-8 text-muted-foreground">{emptyMessage}</div>
{:else}
  <div>
    <div class="flex justify-between items-center mb-4 text-sm text-muted-foreground">
      <span>{results.totalHits} results found</span>
      <span>{results.processingTimeMs}ms</span>
    </div>

    <div class="space-y-4">
      {#each results.hits as hit, index}
        <div class="p-3 border border-border rounded-lg hover:bg-muted" data-index={index}>
          <h3 class="font-medium">{defaultLabel(hit)}</h3>
          {#if hit.description}
            <p class="text-sm text-muted-foreground mt-1">{hit.description}</p>
          {/if}
        </div>
      {/each}
    </div>
  </div>
{/if}
