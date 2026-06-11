<script setup lang="ts">
import { ref } from 'vue';
import { uploadKeyEndpoint } from '@/lib/storage/runtime-endpoints';

interface ImageItem {
  key: string;
  url: string;
  alt?: string;
}

interface Props {
  images: ImageItem[];
}

const props = defineProps<Props>();
const emit = defineEmits<{
  deleted: [string];
  selected: [ImageItem];
}>();

const selectedImage = ref<ImageItem | null>(null);

function selectImage(image: ImageItem) {
  selectedImage.value = image;
  emit('selected', image);
}

async function deleteImage(image: ImageItem) {
  const ok = confirm('Are you sure you want to delete this image?');
  if (!ok) return;

  try {
    await $fetch(uploadKeyEndpoint(image.key), { method: 'DELETE' });
    emit('deleted', image.key);
  } catch (error) {
    console.error('Delete failed:', error);
  }
}
</script>

<template>
  <section class="image-gallery">
    <p v-if="!props.images.length" class="empty">No images uploaded yet</p>

    <ul v-else class="grid">
      <li v-for="image in props.images" :key="image.key" class="card">
        <img :src="image.url" :alt="image.alt || 'Uploaded image'" @click="selectImage(image)" />
        <div class="actions">
          <button type="button" @click="selectImage(image)">Preview</button>
          <button type="button" @click="deleteImage(image)">Delete</button>
        </div>
      </li>
    </ul>

    <div v-if="selectedImage" class="lightbox" @click="selectedImage = null">
      <img :src="selectedImage.url" :alt="selectedImage.alt || 'Selected image'" />
    </div>
  </section>
</template>

<style scoped>
.empty { color: #6b7280; }
.grid { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
.card { display: grid; gap: 0.4rem; }
.card img { width: 100%; aspect-ratio: 1 / 1; object-fit: cover; border-radius: 0.5rem; cursor: pointer; }
.actions { display: flex; gap: 0.4rem; }
.actions button { padding: 0.35rem 0.5rem; border: 1px solid #d1d5db; border-radius: 0.4rem; }
.lightbox { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.9); display: grid; place-items: center; padding: 1rem; z-index: 50; }
.lightbox img { max-width: min(96vw, 1100px); max-height: 90vh; object-fit: contain; }
</style>
