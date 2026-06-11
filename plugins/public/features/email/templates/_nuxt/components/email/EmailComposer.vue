<script setup lang="ts">
import { ref } from 'vue';
import { emailEndpoint } from '@/lib/email/runtime-endpoints';

interface Props {
  defaultTo?: string;
  defaultSubject?: string;
}

const props = withDefaults(defineProps<Props>(), {
  defaultTo: '',
  defaultSubject: ''
});

const emit = defineEmits<{
  sent: [{ success: boolean; messageId?: string }];
}>();

const to = ref(props.defaultTo);
const subject = ref(props.defaultSubject);
const content = ref('');
const sending = ref(false);
const error = ref<string | null>(null);
const success = ref(false);

async function handleSend() {
  if (!to.value || !subject.value || !content.value) {
    error.value = 'Please fill in all fields';
    return;
  }

  sending.value = true;
  error.value = null;
  success.value = false;

  try {
    const result = await $fetch<{ success: boolean; messageId?: string; error?: string }>(
      emailEndpoint('send'),
      {
        method: 'POST',
        body: {
          to: to.value,
          subject: subject.value,
          html: content.value.includes('<')
            ? content.value
            : `<p>${content.value.replace(/\n/g, '</p><p>')}</p>`,
          text: content.value.replace(/<[^>]*>/g, '')
        }
      }
    );

    if (result.success) {
      success.value = true;
      content.value = '';
      emit('sent', result);
      return;
    }

    error.value = result.error || 'Failed to send email';
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to send email';
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <section class="email-composer">
    <h3>Compose Email</h3>

    <label>
      <span>To</span>
      <input v-model="to" type="email" placeholder="recipient@example.com" />
    </label>

    <label>
      <span>Subject</span>
      <input v-model="subject" placeholder="Email subject" />
    </label>

    <label>
      <span>Message</span>
      <textarea v-model="content" rows="8" placeholder="Type your message here..." />
    </label>

    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="success" class="success">Email sent successfully!</p>

    <button :disabled="sending" @click="handleSend">
      {{ sending ? 'Sending...' : 'Send Email' }}
    </button>
  </section>
</template>

<style scoped>
.email-composer { display: grid; gap: 0.75rem; max-width: 42rem; }
label { display: grid; gap: 0.35rem; }
input, textarea, button { padding: 0.55rem; border: 1px solid #d1d5db; border-radius: 0.4rem; }
button { cursor: pointer; }
.error { color: #b91c1c; }
.success { color: #166534; }
</style>
