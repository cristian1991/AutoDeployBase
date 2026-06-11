<script lang="ts">
  // @ts-nocheck
  import { uploadEndpoint } from '../../lib/storage/runtime-endpoints';

  export let accept = '*';
  export let maxSize = 10485760;
  export let multiple = false;

  let uploading = false;
  let progress = 0;
  let uploadedFiles: Array<{ key: string; url: string; filename: string; size: number }> = [];

  async function uploadFiles(files: File[]) {
    uploading = true;
    progress = 0;
    const uploaded: Array<{ key: string; url: string; filename: string; size: number }> = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (file.size > maxSize) {
        continue;
      }

      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch(uploadEndpoint(), { method: 'POST', body: formData });
      const result = await response.json();
      if (result.success) {
        uploaded.push({ key: result.key, url: result.url, filename: file.name, size: file.size });
      }
      progress = Math.round(((i + 1) / files.length) * 100);
    }

    uploadedFiles = uploadedFiles.concat(uploaded);
    uploading = false;
    progress = 0;
  }

  function handleChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const files = Array.from(input.files || []);
    if (files.length > 0) {
      void uploadFiles(files);
    }
  }
</script>

<section class="file-uploader">
  <label>
    <span>Select file</span>
    <input type="file" {accept} {multiple} disabled={uploading} on:change={handleChange} />
  </label>
  {#if uploading}<p>Uploading... {progress}%</p>{/if}
  {#if uploadedFiles.length}
    <ul>{#each uploadedFiles as file}<li>{file.filename}</li>{/each}</ul>
  {/if}
</section>
