<template>
  <div class="container mx-auto py-8 max-w-2xl">
    <UiCard>
      <UiCardHeader>
        <UiCardTitle>Create ${name}</UiCardTitle>
      </UiCardHeader>
      <UiCardContent>
        <form @submit.prevent="handleSubmit" class="space-y-4">
${fields.map(f => `          <div>
            <label class="text-sm font-medium">${f.name}</label>
            <UiInput
              v-model="formData.${f.name}"
              type="${getInputType(f.type)}"
              ${f.required ? 'required' : ''}
            />
          </div>`).join('\n')}
          <div class="flex gap-4">
            <UiButton type="submit" :disabled="isSubmitting">
              {{ isSubmitting ? 'Creating...' : 'Create' }}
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
const router = useRouter()
const api = useApi()

const formData = reactive({
${fields.map(f => `  ${f.name}: ${getDefaultValue(f.type)},`).join('\n')}
})

const isSubmitting = ref(false)
const submitError = ref<string | null>(null)

async function handleSubmit() {
  isSubmitting.value = true
  submitError.value = null

  const result = await api.post('/${plural}', formData)

  if (result.error) {
    submitError.value = result.error
    isSubmitting.value = false
    return
  }

  router.push('/${plural}')
}

useHead({
  title: 'Create ${name}',
})
</script>
