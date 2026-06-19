import { useQuery, useMutation } from "@tanstack/react-query";
import { useSearchStore } from "../store/searchStore";
import { searchAPI } from "../utils/api";
import { useDebounce } from "./useDebounce";

export function useSearchResults(q: string, page: number, enabled = true) {
  const { filters } = useSearchStore();
  return useQuery({
    queryKey: ["search", q, page, filters],
    queryFn: () => searchAPI.search(q, page, filters),
    enabled: enabled && q.length >= 2,
    staleTime: 1000 * 60 * 5,       // 5 min — matches backend cache TTL
    gcTime: 1000 * 60 * 10,
    placeholderData: (prev) => prev, // keep previous page data while loading
  });
}

export function useSuggestions(q: string, enabled = true) {
  const debouncedQ = useDebounce(q, 180);
  return useQuery({
    queryKey: ["suggest", debouncedQ],
    queryFn: () => searchAPI.suggest(debouncedQ),
    enabled: enabled && debouncedQ.length >= 2,
    staleTime: 1000 * 30,
  });
}

export function useTrending(period = "24h") {
  return useQuery({
    queryKey: ["trending", period],
    queryFn: () => searchAPI.trending(period),
    staleTime: 1000 * 60 * 15,
  });
}

export function useRecordClick() {
  const { sessionId } = useSearchStore();
  return useMutation({
    mutationFn: ({
      page_id, query, position,
    }: { page_id: number; query: string; position: number }) =>
      searchAPI.click(page_id, query, position, sessionId),
  });
}
