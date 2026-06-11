import { Link } from 'react-router-dom';
import { use${Name}s, useDelete${Name} } from '@/hooks/use${Name}';
import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Spinner } from '@/components/ui/Spinner';

export default function ${Name}ListPage() {
  const { data: items, isLoading, error } = use${Name}s();
  const deleteMutation = useDelete${Name}();

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this ${name}?')) {
      await deleteMutation.mutateAsync(id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center text-destructive">
          Failed to load ${plural}. Please try again.
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">${Name}s</h1>
        <Link to="/${plural}/new">
          <Button>Add ${Name}</Button>
        </Link>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
${tableHeaders}
              <TableHead className="w-[150px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!items?.length ? (
              <TableRow>
                <TableCell colSpan={${emptyColSpan}} className="text-center text-muted-foreground">
                  No ${plural} found.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => (
                <TableRow key={item.id}>
${tableCells}
                  <TableCell>
                    <div className="flex gap-2">
                      <Link to={`/${plural}/${item.id}`}>
                        <Button variant="ghost" size="sm">
                          Edit
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(item.id)}
                        disabled={deleteMutation.isPending}
                      >
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
