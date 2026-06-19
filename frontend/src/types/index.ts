export interface SearchResult {
  id: number;
  url: string;
  title: string;
  description: string | null;
  domain: string;
  favicon_url: string | null;
  og_image: string | null;
  language: string | null;
  rank_score: number;
  last_crawled_at: string | null;
  last_modified_at: string | null;
  snippet: string | null;
}

export interface SearchResponse {
  query: string;
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
  duration_ms: number;
  results: SearchResult[];
  related_searches: string[];
  spell_suggestion: string | null;
}

export interface SuggestResponse {
  query: string;
  suggestions: string[];
}

export interface TrendingResponse {
  period: string;
  queries: string[];
}

export type SortOption = "relevance" | "date" | "authority";
export type SearchType = "web" | "image" | "news";
export type Theme = "light" | "dark" | "system";

export interface SearchFilters {
  lang?: string;
  sort: SortOption;
  type: SearchType;
  domain?: string;
  after?: string;
  before?: string;
  safe: boolean;
}

export interface User {
  id: number;
  email: string;
  username: string | null;
  full_name: string | null;
  role: string;
  theme: Theme;
  language: string;
  is_verified: boolean;
  total_searches: number;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface AdminStats {
  pages_total: number;
  pages_indexed: number;
  queries_24h: number;
  queue_pending: number;
}
