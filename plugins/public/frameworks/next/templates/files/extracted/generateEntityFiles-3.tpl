'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { apiClient } from '@/lib/api'

interface ${name} {
  id: string
${typeFields}
}

export default function ${name}DetailPage() {
  const params = useParams()
  const router = useRouter()
  const queryClient = useQueryClient()
  const id = params.id as string

  const { data, isLoading } = useQuery({
    queryKey: ['${plural}', id],
    queryFn: () => apiClient.get<${name}>(`/api/${plural}/${id}`),
  })

  const [formData, setFormData] = useState({
${initialFormState}
  })

  useEffect(() => {
    if (data?.data) {
      setFormData({
${detailFormState}
      })
    }
  }, [data])

  const updateMutation = useMutation({
    mutationFn: (updates: typeof formData) => apiClient.put(`/api/${plural}/${id}`, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['${plural}'] })
      router.push('/${plural}')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => apiClient.delete(`/api/${plural}/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['${plural}'] })
      router.push('/${plural}')
    },
  })

  if (isLoading) {
    return <div className="p-8">Loading...</div>
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateMutation.mutate(formData)
  }

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Edit ${name}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
${formFields}
            <div className="flex gap-4">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save'}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </Button>
              <Button type="button" variant="outline" onClick={() => router.back()}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
