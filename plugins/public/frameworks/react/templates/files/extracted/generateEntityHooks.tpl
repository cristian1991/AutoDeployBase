import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ${name}Api } from '@/api/${name}';
import type { Create${Name}Input, Update${Name}Input } from '@/types/${name}';

const QUERY_KEY = '${plural}';

export function use${Name}s() {
  return useQuery({
    queryKey: [QUERY_KEY],
    queryFn: ${name}Api.getAll,
  });
}

export function use${Name}(id: string) {
  return useQuery({
    queryKey: [QUERY_KEY, id],
    queryFn: () => ${name}Api.getById(id),
    enabled: !!id,
  });
}

export function useCreate${Name}() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Create${Name}Input) => ${name}Api.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}

export function useUpdate${Name}() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Update${Name}Input }) =>
      ${name}Api.update(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY, id] });
    },
  });
}

export function useDelete${Name}() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => ${name}Api.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });
}
