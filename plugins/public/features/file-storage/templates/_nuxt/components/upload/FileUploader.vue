<script setup lang="ts">
import { ref } from 'vue';
import { uploadEndpoint } from '@/lib/storage/runtime-endpoints';

interface UploadedFile {
  key: string;
  url: string;
  filename: string;
  size: number;
}

interface Props {
  accept?: string;
  maxSize?: number;
  multiple?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  accept: '*',
  maxSize: 10485760,
  multiple: false
});

const emit = defineEmits<{
  uploaded: [UploadedFile[]];
  error: [string];
}>();

const uploading = ref(false);
const progress = ref(0);
const uploadedFiles = ref<UploadedFile[]>([]);

async function uploadFiles(files: File[]) {
  uploading.value = true;
  progress.value = 0;

  const done: UploadedFile[] = [];
  const total = files.length;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];

    if (file.size > props.maxSize) {
      emit('error', `File "${file.name}" exceeds maximum size`);
      continue;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);

      const result = await $fetch<{ success: boolean; key: string; url: string; error?: string }>(
        uploadEndpoint(),
        { method: 'POST', body: formData }
      );

      if (!result.success) {
        emit('error', result.error || 'Upload failed');
        continue;
      }

      done.push({ key: result.key, url: result.url, filename: file.name, size: file.size });
    } catch (err) {
      emit('error', err instanceof Error ? err.message : 'Upload failed');
    }

    progress.value = Math.round(((i + 1) / total) * 100);
  }

  uploadedFiles.value = uploadedFiles.value.concat(done);
  emit('uploaded', done);
  uploading.value = false;
  progress.value = 0;
}

function onFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  if (!props.multiple && files.length > 1) {
    emit('error', 'Only single file upload is allowed');
    return;
  }
  if (files.length > 0) {
    void uploadFiles(files);
  }
}
</script>

<template>
  <section class="file-uploader">
    <label>
      <span>Select file</span>
      <input :accept="accept" :multiple="multiple" type="file" :disabled="uploading" @change="onFileSelect" />
    </label>

    <p v-if="uploading">Uploading... {{ progress }}%</p>

    <ul v-if="uploadedFiles.length">
      <li v-for="file in uploadedFiles" :key="file.key">{{ file.filename }} ({{ Math.round(file.size / 1024) }}KB)</li>
    </ul>
  </section>
</template>

<style scoped>
.file-uploader { display: grid; gap: 0.65rem; }
label { display: grid; gap: 0.25rem; }
input { padding: 0.45rem; border: 1px solid #d1d5db; border-radius: 0.4rem; }
ul { margin: 0; padding-left: 1.2rem; }
</style>
