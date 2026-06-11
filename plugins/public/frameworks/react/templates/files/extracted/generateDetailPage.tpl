import { useState, useEffect, type FormEvent } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { use${Name}, useUpdate${Name}, useDelete${Name} } from '@/hooks/use${Name}';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import type { Update${Name}Input } from '@/types/${name}';

export default function ${Name}DetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: item, isLoading, error } = use${Name}(id!);
  const updateMutation = useUpdate${Name}();
  const deleteMutation = useDelete${Name}();

  const [formData, setFormData] = useState<Update${Name}Input>({});

  useEffect(() => {
    if (item) {
      setFormData({
${itemAssignments}
      });
    }
  }, [item]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await updateMutation.mutateAsync({ id: id!, data: formData });
    navigate('/${plural}');
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this ${name}?')) {
      await deleteMutation.mutateAsync(id!);
      navigate('/${plural}');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center text-destructive">
          ${Name} not found.
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Edit ${Name}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
${fieldInputs}

            <div className="flex gap-2 pt-4">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
              <Link to="/${plural}">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
            </div>
          </form>

          <div className="mt-8 pt-4 border-t">
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              Delete ${Name}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
