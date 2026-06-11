<script lang="ts">
  import { usePresence, type PresenceMember } from '../../hooks/usePresence';

  export let channel: string;
  export let userId: string;
  export let userInfo: Record<string, any> | undefined = undefined;
  export let showCount = true;

  const { members, isJoined } = usePresence({ channel, userId, userInfo });

  function memberLabel(member: PresenceMember) {
    return member.info?.name || member.info?.email || member.id;
  }
</script>

{#if !$isJoined}
  <div class="text-muted-foreground">Connecting...</div>
{:else}
  <div>
    {#if showCount}
      <div class="text-sm text-muted-foreground mb-2">{$members.length} online</div>
    {/if}
    <div class="space-y-2">
      {#each $members as member}
        <div class="flex items-center gap-2 p-2 rounded-lg" class:bg-primary\/10={member.id === userId} class:bg-muted={member.id !== userId}>
          <div class="w-2 h-2 bg-green-500 rounded-full"></div>
          <span class="text-sm font-medium">{memberLabel(member)}{member.id === userId ? ' (you)' : ''}</span>
        </div>
      {/each}
    </div>
  </div>
{/if}
