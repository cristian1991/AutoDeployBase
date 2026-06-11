'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { apiClient } from '@/lib/api'

interface ${name} {
  id: string
${typeFields}
}

export default function ${name}ListPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['${plural}'],
    queryFn: () => apiClient.get<${name}[]>('/api/${plural}'),
  })

  if (isLoading) {
    return <div className="p-8">Loading...</div>
  }

  if (error || data?.error) {
    return <div className="p-8 text-destructive">Error: {data?.error || 'Failed to load'}</div>
  }

  const items = data?.data || []

  return (
    <div className="container mx-auto py-8">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>${name}s</CardTitle>
          <Link href="/${plural}/new">
            <Button>Create ${name}</Button>
          </Link>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
${tableHeaders}
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.id}</TableCell>
${tableCells}
                  <TableCell>
                    <Link href={`${detailHrefPrefix}/${item.id}`}>
                      <Button variant="outline" size="sm">View</Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
              {items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={${emptyColSpan}} className="text-center text-muted-foreground">
                    No ${plural} found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
