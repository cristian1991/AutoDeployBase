export function useFetchData<T>(key: string, endpoint: string) {
  const config = useRuntimeConfig()

  return useAsyncData<T>(key, () =>
    $fetch(`${config.public.apiBase}${endpoint}`)
  )
}
