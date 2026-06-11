<template>
  <div class="container mx-auto py-8 max-w-2xl">
    <UiCard>
      <UiCardHeader>
        <UiCardTitle>Edit ${name}</UiCardTitle>
      </UiCardHeader>
      <UiCardContent>
        <div v-if="pending" class="text-center py-8">Loading...</div>
        <form v-else @submit.prevent="handleUpdate" class="space-y-4">
${fields.map(f => `          <div>
            <label class="text-sm font-medium">${f.name}</label>
            <UiInput
              v-model="formData.${f.name}"
              type="${getInputType(f.type)}"
            />
          </div>`).join('\n')}
          <div class="flex gap-4">
            <UiButton type="submit" :disabled="isSubmitting">
              {{ isSubmitting ? 'Saving...' : 'Save' }}
            </UiButton>
            <UiButton
              type="button"
              variant="destructive"
              @click="handleDelete"
              :disabled="isDeleting"
            >
              {{ isDeleting ? 'Deleting...' : 'Delete' }}
            </UiButton>
            <UiButton type="button" variant="outline" @click="router.back()">
              Cancel
            </UiButton>
          </div>
          <p v-if="submitError" class="text-destructive text-sm">{{ submitError }}</p>
        </form>
      </UiCardContent>
    </UiCard>
  </div>
</template>

<script setup lang="ts">
interface ${name} {
  id: string
${fields.map(f => `  ${f.name}: ${mapFieldTypeToTS(f.type)}`).join('\n')}
}

const route = useRoute()
const router = useRouter()
const api = useApi()
const id = route.params.id as string

const { data, pending } = useFetchData<${name}>('${nameLower}-' + id, `/${plural}/${id}`)

const formData = reactive({
${fields.map(f => `  ${f.name}: ${getDefaultValue(f.type)},`).join('\n')}
})

const isSubmitting = ref(false)
const isDeleting = ref(false)
const submitError = ref<string | null>(null)

watch(data, (newData) => {
  if (newData) {
${fields.map(f => `    formData.${f.name} = newData.${f.name}`).join('\n')}
  }
}, { immediate: true })

async function handleUpdate() {
  isSubmitting.value = true
  submitError.value = null

  const result = await api.put(`/${plural}/${id}`, formData)

  if (result.error) {
    submitError.value = result.error
    isSubmitting.value = false
    return
  }

  router.push('/${plural}')
}

async function handleDelete() {
  if (!confirm('Are you sure you want to delete this ${nameLower}?')) return

  isDeleting.value = true
  submitError.value = null

  const result = await api.delete(`/${plural}/${id}`)

  if (result.error) {
    submitError.value = result.error
    isDeleting.value = false
    return
  }

  router.push('/${plural}')
}

useHead({
  title: 'Edit ${name}',
})
</script>
