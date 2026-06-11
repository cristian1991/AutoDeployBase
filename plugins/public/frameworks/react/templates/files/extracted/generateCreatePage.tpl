import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCreate${Name} } from '@/hooks/use${Name}';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import type { Create${Name}Input } from '@/types/${name}';

export default function ${Name}CreatePage() {
  const navigate = useNavigate();
  const createMutation = useCreate${Name}();

  const [formData, setFormData] = useState<Partial<Create${Name}Input>>({});

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await createMutation.mutateAsync(formData as Create${Name}Input);
    navigate('/${plural}');
  };

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>New ${Name}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
${fieldInputs}

            <div className="flex gap-2 pt-4">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create ${Name}'}
              </Button>
              <Link to="/${plural}">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
