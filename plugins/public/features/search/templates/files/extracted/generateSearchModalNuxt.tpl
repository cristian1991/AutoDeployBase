<script setup lang="ts">
import { ref } from 'vue';
import SearchBox from './SearchBox.vue';
import SearchResults from './SearchResults.vue';

interface Props {
  isOpen: boolean;
  index?: string;
  placeholder?: string;
}

const props = withDefaults(defineProps<Props>(), {
  index: 'default',
  placeholder: 'Search...'
});

const emit = defineEmits<{
  close: [];
}>();

const loading = ref(false);
const page = ref(0);
const results = ref<any>(null);

async function handleSearch(query: string) {
  if (!query.trim()) {
    results.value = null;
    return;
  }

  loading.value = true;
  try {
    const data = await $fetch('/api/search', {
      query: {
        q: query,
        index: props.index,
        page: String(page.value)
      }
    });
    results.value = data;
  } catch (error) {
    console.error('Search error:', error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div v-if="isOpen" class="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
    <div class="fixed inset-0 bg-background/80 backdrop-blur-sm" @click="emit('close')" />
    <div class="relative w-full max-w-xl bg-background border border-border rounded-xl shadow-lg">
      <div class="p-4 border-b border-border">
        <SearchBox :placeholder="placeholder" :auto-focus="true" @search="handleSearch" />
      </div>
      <div class="p-4 max-h-[60vh] overflow-y-auto">
        <div v-if="loading" class="text-center py-8 text-muted-foreground">Searching...</div>
        <SearchResults v-else :results="results" @page-change="(nextPage) => (page = nextPage)" />
      </div>
    </div>
  </div>
</template>
