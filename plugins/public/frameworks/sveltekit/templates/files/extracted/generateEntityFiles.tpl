<script lang="ts">
  import { Button, Card, CardHeader, CardTitle, CardContent, Table } from '$components/ui';

  let { data } = $props();
</script>

<svelte:head>
  <title>${name}s</title>
</svelte:head>

<div class="container mx-auto py-8">
  <Card>
    <CardHeader class="flex flex-row items-center justify-between">
      <CardTitle>${name}s</CardTitle>
      <a href="/${plural}/new">
        <Button>Create ${name}</Button>
      </a>
    </CardHeader>
    <CardContent>
      <Table>
        <thead>
          <tr class="border-b">
            <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground">ID</th>
${fields.slice(0, 4).map(f => `            <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground">${f.name}</th>`).join('\n')}
            <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Actions</th>
          </tr>
        </thead>
        <tbody>
          {#each data.items as item (item.id)}
            <tr class="border-b hover:bg-muted/50">
              <td class="p-4 align-middle">{item.id}</td>
${fields.slice(0, 4).map(f => `              <td class="p-4 align-middle">{item.${f.name}}</td>`).join('\n')}
              <td class="p-4 align-middle">
                <a href="/${plural}/{item.id}">
                  <Button variant="outline" size="sm">View</Button>
                </a>
              </td>
            </tr>
          {:else}
            <tr>
              <td colspan="${fields.slice(0, 4).length + 2}" class="p-4 text-center text-muted-foreground">
                No ${plural} found
              </td>
            </tr>
          {/each}
        </tbody>
      </Table>
    </CardContent>
  </Card>
</div>
