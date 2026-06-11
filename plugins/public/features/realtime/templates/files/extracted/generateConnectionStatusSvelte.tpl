<script lang="ts">
  import { onDestroy } from 'svelte';
  import { getConnectionState, onConnectionStateChange, type ConnectionState } from '../../lib/realtime/client';

  export let showLabel = true;

  let state: ConnectionState = getConnectionState();

  const off = onConnectionStateChange((nextState) => {
    state = nextState;
  });

  onDestroy(() => {
    if (typeof off === 'function') off();
  });

  $: connectionLabel = ({
    connected: 'Connected',
    connecting: 'Connecting',
    reconnecting: 'Reconnecting',
    disconnected: 'Disconnected',
    error: 'Error'
  })[state];
</script>

<div class="flex items-center gap-2">
  <div class="w-2.5 h-2.5 rounded-full"></div>
  {#if showLabel}
    <span class="text-sm text-muted-foreground">{connectionLabel}</span>
  {/if}
</div>
