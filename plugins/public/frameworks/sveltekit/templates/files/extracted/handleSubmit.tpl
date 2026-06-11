<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Input, Card, CardHeader, CardTitle, CardContent } from '$components/ui';
  import { apiClient } from '$lib/api';

  let { data } = $props();

  let isSubmitting = $state(false);
  let isDeleting = $state(false);
  let error = $state<string | null>(null);

  let formData = $state({
${fields.map(f => `    ${f.name}: data.item.${f.name},`).join('\n')}
  });

  async function handleUpdate(e: SubmitEvent) {
    e.preventDefault();
    isSubmitting = true;
    error = null;

    const result = await apiClient.put(`/api/${plural}/${data.item.id}`, formData);

    if (result.error) {
      error = result.error;
      isSubmitting = false;
      return;
    }

    goto('/${plural}');
  }

  async function handleDelete() {
    if (!confirm('Are you sure you want to delete this ${nameLower}?')) return;

    isDeleting = true;
    error = null;

    const result = await apiClient.delete(`/api/${plural}/${data.item.id}`);

    if (result.error) {
      error = result.error;
      isDeleting = false;
      return;
    }

    goto('/${plural}');
  }
</script>

<svelte:head>
  <title>Edit ${name}</title>
</svelte:head>

<div class="container mx-auto py-8 max-w-2xl">
  <Card>
    <CardHeader>
      <CardTitle>Edit ${name}</CardTitle>
    </CardHeader>
    <CardContent>
      <form onsubmit={handleUpdate} class="space-y-4">
${fields.map(f => `        <div>
          <label class="text-sm font-medium">${f.name}</label>
          <Input
            type="${getInputType(f.type)}"
            bind:value={formData.${f.name}}
          />
        </div>`).join('\n')}
        <div class="flex gap-4">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save'}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onclick={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </Button>
          <a href="/${plural}">
            <Button variant="outline" type="button">Cancel</Button>
          </a>
        </div>
        {#if error}
          <p class="text-destructive text-sm">{error}</p>
        {/if}
      </form>
    </CardContent>
  </Card>
</div>
