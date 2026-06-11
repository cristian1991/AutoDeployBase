<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Input, Card, CardHeader, CardTitle, CardContent } from '$components/ui';
  import { apiClient } from '$lib/api';

  let isSubmitting = $state(false);
  let error = $state<string | null>(null);

  let formData = $state({
${fields.map(f => `    ${f.name}: ${getDefaultValue(f.type)},`).join('\n')}
  });

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    isSubmitting = true;
    error = null;

    const result = await apiClient.post('/api/${plural}', formData);

    if (result.error) {
      error = result.error;
      isSubmitting = false;
      return;
    }

    goto('/${plural}');
  }
</script>

<svelte:head>
  <title>Create ${name}</title>
</svelte:head>

<div class="container mx-auto py-8 max-w-2xl">
  <Card>
    <CardHeader>
      <CardTitle>Create ${name}</CardTitle>
    </CardHeader>
    <CardContent>
      <form onsubmit={handleSubmit} class="space-y-4">
${fields.map(f => `        <div>
          <label class="text-sm font-medium">${f.name}</label>
          <Input
            type="${getInputType(f.type)}"
            bind:value={formData.${f.name}}
            ${f.required ? 'required' : ''}
          />
        </div>`).join('\n')}
        <div class="flex gap-4">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create'}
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
