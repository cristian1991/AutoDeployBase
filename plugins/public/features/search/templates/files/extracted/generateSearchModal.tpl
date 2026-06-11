'use client';

import { useState, useEffect, useCallback } from 'react';
import { SearchBox } from './SearchBox';
import { SearchResults } from './SearchResults';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  index?: string;
  renderHit?: (hit: any, index: number) => React.ReactNode;
  placeholder?: string;
}

export function SearchModal({
  isOpen,
  onClose,
  index = 'default',
  renderHit,
  placeholder = 'Search...',
}: SearchModalProps) {
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);

  const handleSearch = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults(null);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        q: query,
        index,
        page: page.toString(),
      });
      const res = await fetch(`/api/search?${params}`);
      const data = await res.json();
      setResults(data);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, [index, page]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (!isOpen) onClose(); // toggle
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const defaultRenderHit = (hit: any, idx: number) => (
    <div className="p-3 border border-border rounded-lg hover:bg-muted cursor-pointer">
      <h3 className="font-medium">{hit.title || hit.name || 'Untitled'}</h3>
      {hit.description && (
        <p className="text-sm text-muted-foreground mt-1">{hit.description}</p>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
      <div 
        className="fixed inset-0 bg-background/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-xl bg-background border border-border rounded-xl shadow-lg">
        <div className="p-4 border-b border-border">
          <SearchBox
            onSearch={handleSearch}
            placeholder={placeholder}
            autoFocus
          />
        </div>
        
        <div className="p-4 max-h-[60vh] overflow-y-auto">
          {loading && (
            <div className="text-center py-8 text-muted-foreground">
              Searching...
            </div>
          )}
          
          {!loading && results && (
            <SearchResults
              {...results}
              renderHit={renderHit || defaultRenderHit}
              onPageChange={setPage}
            />
          )}
          
          {!loading && !results && (
            <div className="text-center py-8 text-muted-foreground">
              Start typing to search
            </div>
          )}
        </div>

        <div className="p-3 border-t border-border text-xs text-muted-foreground flex justify-between">
          <span>Press <kbd className="px-1.5 py-0.5 bg-muted rounded">ESC</kbd> to close</span>
          <span><kbd className="px-1.5 py-0.5 bg-muted rounded">⌘K</kbd> to toggle</span>
        </div>
      </div>
    </div>
  );
}
