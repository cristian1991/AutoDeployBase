<script setup lang="ts">
import { ref, watch } from 'vue';

interface Props {
  placeholder?: string;
  debounceMs?: number;
  autoFocus?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: 'Search...',
  debounceMs: 300,
  autoFocus: false
});

const emit = defineEmits<{
  search: [string];
}>();

const query = ref('');
let timer: ReturnType<typeof setTimeout> | null = null;

watch(query, (value) => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => emit('search', value), props.debounceMs);
});

function clearQuery() {
  query.value = '';
}
</script>

<template>
  <div class="relative">
    <input
      v-model="query"
      type="text"
      :placeholder="placeholder"
      :autofocus="autoFocus"
      class="w-full px-4 py-2 pl-10 border border-border rounded-lg bg-background text-foreground"
    />
    <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
    <button v-if="query" class="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" @click="clearQuery">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  </div>
</template>
