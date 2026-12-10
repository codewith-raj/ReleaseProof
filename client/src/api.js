import { QueryClient, useQuery, useMutation } from '@tanstack/react-query';
export const cache = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 15000, refetchOnWindowFocus: true },
  },
});
export async function api(path, method = 'GET', body) {
  const response = await fetch('/api/v1' + path, {
    method,
    credentials: 'same-origin',
    headers:
      method === 'GET'
        ? {}
        : { 'Content-Type': 'application/json', 'X-ReleaseProof': 'workspace' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    if (response.status === 401 && !path.startsWith('/auth/')) {
      cache.clear();
      cache.setQueryData(['/auth/me'], null);
    }
    const error = new Error(
      payload?.error?.message ??
        'Unable to reach ReleaseProof. Check the API connection.',
    );
    error.status = response.status;
    throw error;
  }
  return payload.data;
}
export const useData = (path) =>
  useQuery({
    queryKey: [path],
    queryFn: () => api(path),
    enabled: Boolean(path),
  });
export function useWrite() {
  return useMutation({
    mutationFn: ({ path, method = 'POST', body }) => api(path, method, body),
    onSuccess: () => cache.invalidateQueries(),
    onError: (error) => {
      if (error.status === 409) cache.invalidateQueries();
    },
  });
}
