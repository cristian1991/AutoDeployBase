<script lang="ts">
  // @ts-nocheck
  import { emailEndpoint } from '../../lib/email/runtime-endpoints';

  export let defaultTo = '';
  export let defaultSubject = '';

  let to = defaultTo;
  let subject = defaultSubject;
  let content = '';
  let sending = false;
  let error: string | null = null;
  let success = false;

  async function handleSend() {
    if (!to || !subject || !content) {
      error = 'Please fill in all fields';
      return;
    }

    sending = true;
    error = null;
    success = false;

    try {
      const response = await fetch(emailEndpoint('send'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to,
          subject,
          html: content.includes('<') ? content : `<p>${content.replace(/\n/g, '</p><p>')}</p>`,
          text: content.replace(/<[^>]*>/g, '')
        })
      });
      const result = await response.json();
      if (result.success) {
        success = true;
        content = '';
      } else {
        error = result.error || 'Failed to send email';
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Failed to send email';
    } finally {
      sending = false;
    }
  }
</script>

<section class="email-composer">
  <h3>Compose Email</h3>
  <label><span>To</span><input bind:value={to} type="email" placeholder="recipient@example.com" /></label>
  <label><span>Subject</span><input bind:value={subject} placeholder="Email subject" /></label>
  <label><span>Message</span><textarea bind:value={content} rows="8" placeholder="Type your message here..."></textarea></label>
  {#if error}<p class="error">{error}</p>{/if}
  {#if success}<p class="success">Email sent successfully!</p>{/if}
  <button type="button" disabled={sending} on:click={handleSend}>{sending ? 'Sending...' : 'Send Email'}</button>
</section>
