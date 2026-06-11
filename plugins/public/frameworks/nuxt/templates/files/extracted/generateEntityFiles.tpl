<template>
  <div class="container mx-auto py-8">
    <UiCard>
      <UiCardHeader class="flex flex-row items-center justify-between">
        <UiCardTitle>${name}s</UiCardTitle>
        <NuxtLink to="/${plural}/new">
          <UiButton>Create ${name}</UiButton>
        </NuxtLink>
      </UiCardHeader>
      <UiCardContent>
        <div v-if="pending" class="text-center py-8">Loading...</div>
        <div v-else-if="error" class="text-destructive py-8">
          Error: {{ error.message }}
        </div>
        <UiTable v-else>
          <thead>
            <tr class="border-b">
              <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground">ID</th>
${fields.slice(0, 4).map(f => `              <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground">${f.name}</th>`).join('\n')}
              <th class="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in data" :key="item.id" class="border-b hover:bg-muted/50">
              <td class="p-4 align-middle">{{ item.id }}</td>
${fields.slice(0, 4).map(f => `              <td class="p-4 align-middle">{{ item.${f.name} }}</td>`).join('\n')}
              <td class="p-4 align-middle">
                <NuxtLink :to="`/${plural}/${item.id}`">
                  <UiButton variant="outline" size="sm">View</UiButton>
                </NuxtLink>
              </td>
            </tr>
            <tr v-if="!data?.length">
              <td :colspan="${fields.slice(0, 4).length + 2}" class="p-4 text-center text-muted-foreground">
                No ${plural} found
              </td>
            </tr>
          </tbody>
        </UiTable>
      </UiCardContent>
    </UiCard>
  </div>
</template>

<script setup lang="ts">
interface ${name} {
  id: string
${fields.map(f => `  ${f.name}: ${mapFieldTypeToTS(f.type)}`).join('\n')}
}

const { data, pending, error } = useFetchData<${name}[]>('${plural}', '/${plural}')

useHead({
  title: '${name}s',
})
</script>
