<script setup lang="ts">
import { computed } from 'vue';
import { usePresence, type PresenceMember } from '@/hooks/usePresence';

interface Props {
  channel: string;
  userId: string;
  userInfo?: Record<string, any>;
  showCount?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showCount: true
});

const { members, isJoined } = usePresence({
  channel: props.channel,
  userId: props.userId,
  userInfo: props.userInfo
});

const countLabel = computed(() => {
  const count = members.value.length;
  return `${count} ${count === 1 ? 'person' : 'people'} online`;
});

function memberLabel(member: PresenceMember) {
  return member.info?.name || member.info?.email || member.id;
}
</script>

<template>
  <div v-if="!isJoined" class="text-muted-foreground">Connecting...</div>
  <div v-else>
    <div v-if="showCount" class="text-sm text-muted-foreground mb-2">{{ countLabel }}</div>
    <div class="space-y-2">
      <div
        v-for="member in members"
        :key="member.id"
        :class="['flex items-center gap-2 p-2 rounded-lg', member.id === userId ? 'bg-primary/10' : 'bg-muted']"
      >
        <div class="w-2 h-2 bg-green-500 rounded-full" />
        <span class="text-sm font-medium">{{ memberLabel(member) }}<template v-if="member.id === userId"> (you)</template></span>
      </div>
    </div>
  </div>
</template>
