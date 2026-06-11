<script setup lang="ts">
interface SearchResultsPayload {
  hits: any[];
  totalHits: number;
  page: number;
  totalPages: number;
  processingTimeMs: number;
}

interface Props {
  results: SearchResultsPayload | null;
  emptyMessage?: string;
}

withDefaults(defineProps<Props>(), {
  emptyMessage: 'No results found'
});

const emit = defineEmits<{
  pageChange: [number];
}>();

function defaultLabel(hit: any) {
  return hit.title || hit.name || 'Untitled';
}
</script>

<template>
  <div v-if="!results || results.hits.length === 0" class="text-center py-8 text-muted-foreground">
    {{ emptyMessage }}
  </div>
  <div v-else>
    <div class="flex justify-between items-center mb-4 text-sm text-muted-foreground">
      <span>{{ results.totalHits }} results found</span>
      <span>{{ results.processingTimeMs }}ms</span>
    </div>

    <div class="space-y-4">
      <div v-for="(hit, index) in results.hits" :key="index" class="p-3 border border-border rounded-lg hover:bg-muted">
        <h3 class="font-medium">{{ defaultLabel(hit) }}</h3>
        <p v-if="hit.description" class="text-sm text-muted-foreground mt-1">{{ hit.description }}</p>
      </div>
    </div>

    <div v-if="results.totalPages > 1" class="flex justify-center gap-2 mt-6">
      <button
        class="px-3 py-1 rounded border border-border disabled:opacity-50"
        :disabled="results.page === 0"
        @click="emit('pageChange', results.page - 1)"
      >
        Previous
      </button>
      <span class="px-3 py-1">Page {{ results.page + 1 }} of {{ results.totalPages }}</span>
      <button
        class="px-3 py-1 rounded border border-border disabled:opacity-50"
        :disabled="results.page >= results.totalPages - 1"
        @click="emit('pageChange', results.page + 1)"
      >
        Next
      </button>
    </div>
  </div>
</template>
