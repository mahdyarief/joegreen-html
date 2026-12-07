import {
  matchQuery,
  MutationCache,
  QueryClient,
  QueryClientProvider,
  type QueryKey,
} from "@tanstack/react-query";
import type { AxiosError } from "axios";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: { invalidates?: Array<QueryKey> };
    defaultError: AxiosError<{
      code: number;
      errors: Record<string, string>;
      message: string;
    }>;
  }
}

const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      queryClient.invalidateQueries({
        predicate: (query) =>
          mutation.meta?.invalidates?.some((queryKey) =>
            matchQuery({ queryKey }, query)
          ) ?? true,
      });
    },
  }),
  defaultOptions: {
    queries: {
      retry: 0,
    },
  },
});
const TanstackQueryProvider = ({ children }: { children: React.ReactNode }) => {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

export default TanstackQueryProvider;
