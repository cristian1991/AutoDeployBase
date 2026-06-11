<script lang="ts">
  // @ts-nocheck
  import { uploadKeyEndpoint } from '../../lib/storage/runtime-endpoints';

  export let images: Array<{ key: string; url: string; alt?: string }> = [];

  async function deleteImage(image: { key: string }) {
    await fetch(uploadKeyEndpoint(image.key), { method: 'DELETE' });
  }
</script>

<section class="image-gallery">
  {#if images.length === 0}
    <p>No images uploaded yet</p>
  {:else}
    <ul class="grid">
      {#each images as image}
        <li>
          <img src={image.url} alt={image.alt || 'Uploaded image'} />
          <button type="button" on:click={() => deleteImage(image)}>Delete</button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
