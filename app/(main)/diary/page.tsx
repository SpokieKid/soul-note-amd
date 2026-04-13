/**
 * [INPUT]: Depends on /api/diary, components/ui/DiaryCard
 * [OUTPUT]: Diary list page with infinite scroll
 * [POS]: Diary tab in main layout, shows all diary entries
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DiaryCard } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import { useCachedFetch } from "@/lib/cache";

const PAGE_SIZE = 20;

interface DiaryEntry {
  id: string;
  content: string;
  mood: MoodKey | null;
  written_at: string;
  word_count: number | null;
  is_embedded: boolean;
}

interface DiaryPage { data: DiaryEntry[]; total: number }

export default function DiaryListPage() {
  const [extraEntries, setExtraEntries] = useState<DiaryEntry[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const { data: firstPage, loading } = useCachedFetch<DiaryPage>(
    "/api/diary?page=0",
    async () => {
      const res = await fetch(`/api/diary?limit=${PAGE_SIZE}&offset=0`);
      const json = await res.json();
      return { data: json.data || [], total: json.total ?? 0 };
    },
  );

  const entries = [...(firstPage?.data ?? []), ...extraEntries];
  const totalKnown = firstPage?.total ?? 0;

  useEffect(() => {
    if (firstPage) setHasMore(entries.length < totalKnown);
  }, [firstPage, entries.length, totalKnown]);

  const fetchMore = useCallback(async (offset: number) => {
    const res = await fetch(`/api/diary?limit=${PAGE_SIZE}&offset=${offset}`);
    const json = await res.json();
    return { data: (json.data || []) as DiaryEntry[], total: (json.total ?? 0) as number };
  }, []);

  useEffect(() => {
    if (!hasMore || loading) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (observed) => {
        if (observed[0].isIntersecting && !loadingMore) {
          setLoadingMore(true);
          fetchMore(entries.length)
            .then(({ data, total }) => {
              setExtraEntries((prev) => [...prev, ...data]);
              setHasMore(entries.length + data.length < total);
            })
            .catch(() => {})
            .finally(() => setLoadingMore(false));
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, entries.length, fetchMore]);

  return (
    <div className="px-4 md:px-6 pt-[calc(var(--safe-area-top)+1rem)] md:pt-8">
      <div className="flex items-center justify-between mb-6">
        <h1
          className="text-2xl font-bold"
          style={{ fontFamily: "var(--font-display)" }}
        >
          我的日记
        </h1>
        <Link
          href="/diary/new"
          className="w-10 h-10 bg-peach text-white rounded-full flex items-center justify-center text-xl shadow-[var(--shadow-md)] active:scale-95 transition"
        >
          +
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-peach border-t-transparent rounded-full animate-spin" />
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">📝</div>
          <p className="text-ink-secondary mb-1">还没有日记</p>
          <p className="text-sm text-ink-tertiary">
            写下第一篇，让小灵开始认识你
          </p>
          <Link
            href="/diary/new"
            className="inline-block mt-4 px-6 py-2.5 bg-peach text-white rounded-[var(--radius-lg)] text-sm font-medium active:scale-95 transition"
          >
            开始写日记
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3 pb-4">
          {entries.map((entry) => (
            <DiaryCard
              key={entry.id}
              id={entry.id}
              content={entry.content}
              mood={entry.mood}
              writtenAt={entry.written_at}
              wordCount={entry.word_count ?? undefined}
              isEmbedded={entry.is_embedded}
              onClick={() => router.push(`/diary/${entry.id}`)}
            />
          ))}
          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center py-4">
              {loadingMore && (
                <div className="w-5 h-5 border-2 border-peach border-t-transparent rounded-full animate-spin" />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
