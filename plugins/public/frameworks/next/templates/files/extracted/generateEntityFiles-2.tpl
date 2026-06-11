'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { apiClient } from '@/lib/api'

export default function New${name}Page() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [formData, setFormData] = useState({
${initialFormState}
  })

  const mutation = useMutation({
    mutationFn: (data: typeof formData) => apiClient.post('/api/${plural}', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['${plural}'] })
      router.push('/${plural}')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    mutation.mutate(formData)
  }

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Create ${name}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
${formFields}
            <div className="flex gap-4">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Creating...' : 'Create'}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.back()}>
                Cancel
              </Button>
            </div>
            {mutation.error && (
              <p className="text-destructive text-sm">Failed to create ${nameLower}</p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
