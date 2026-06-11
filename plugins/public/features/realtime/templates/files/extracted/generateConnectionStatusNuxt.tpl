<script setup lang="ts">
import { computed, ref } from 'vue';
import { getConnectionState, onConnectionStateChange, type ConnectionState } from '@/lib/realtime/client';

interface Props {
  showLabel?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showLabel: true
});

const state = ref<ConnectionState>(getConnectionState());

onConnectionStateChange((nextState) => {
  state.value = nextState;
});

const config = computed(() => {
  const mapping: Record<ConnectionState, { color: string; label: string; pulse?: boolean }> = {
    connected: { color: 'bg-green-500', label: 'Connected' },
    connecting: { color: 'bg-yellow-500', label: 'Connecting', pulse: true },
    reconnecting: { color: 'bg-yellow-500', label: 'Reconnecting', pulse: true },
    disconnected: { color: 'bg-gray-400', label: 'Disconnected' },
    error: { color: 'bg-red-500', label: 'Error' }
  };
  return mapping[state.value];
});
</script>

<template>
  <div class="flex items-center gap-2">
    <div class="relative">
      <div :class="['w-2.5 h-2.5 rounded-full', config.color]" />
      <div v-if="config.pulse" :class="['absolute inset-0 w-2.5 h-2.5 rounded-full animate-ping', config.color]" />
    </div>
    <span v-if="showLabel" class="text-sm text-muted-foreground">{{ config.label }}</span>
  </div>
</template>
