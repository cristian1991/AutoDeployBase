'use client';

/**
 * Email Composer Component
 *
 * UI for composing and sending emails.
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { emailEndpoint } from '@/lib/email/runtime-endpoints';

interface EmailComposerProps {
  defaultTo?: string;
  defaultSubject?: string;
  onSent?: (result: { success: boolean; messageId?: string }) => void;
}

export function EmailComposer({ defaultTo, defaultSubject, onSent }: EmailComposerProps) {
  const [to, setTo] = useState(defaultTo || '');
  const [subject, setSubject] = useState(defaultSubject || '');
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSend = async () => {
    if (!to || !subject || !content) {
      setError('Please fill in all fields');
      return;
    }

    setSending(true);
    setError(null);
    setSuccess(false);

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
        setSuccess(true);
        setContent('');
        onSent?.(result);
      } else {
        setError(result.error || 'Failed to send email');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email');
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Compose Email</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium">To</label>
          <Input
            type="email"
            value={to}
            onChange={e => setTo(e.target.value)}
            placeholder="recipient@example.com"
          />
        </div>
        <div>
          <label className="text-sm font-medium">Subject</label>
          <Input
            value={subject}
            onChange={e => setSubject(e.target.value)}
            placeholder="Email subject"
          />
        </div>
        <div>
          <label className="text-sm font-medium">Message</label>
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Type your message here..."
            className="w-full min-h-[200px] px-3 py-2 border rounded-md resize-y focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        {error && <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md">{error}</div>}
        {success && (
          <div className="p-3 text-sm text-green-600 bg-green-50 rounded-md">
            Email sent successfully!
          </div>
        )}
      </CardContent>
      <CardFooter>
        <Button onClick={handleSend} disabled={sending}>
          {sending ? 'Sending...' : 'Send Email'}
        </Button>
      </CardFooter>
    </Card>
  );
}

export default EmailComposer;
