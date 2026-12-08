"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, BookMarked, Layers, Search } from "lucide-react";
import BookCover from "@/app/components/books/BookCover";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { type Book, fetchBooks } from "@/lib/api";

type AvailabilityFilter = "all" | "available" | "waitlist";

export default function CatalogPreview() {
  const [books, setBooks] = useState<Book[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [subject, setSubject] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(
    async (nextQuery: string, nextSubject: string, nextAvail: AvailabilityFilter) => {
      try {
        const data = await fetchBooks({
          q: nextQuery,
          subject: nextSubject,
          availability: nextAvail,
        });
        setBooks(data.books);
        setSubjects(data.subjects);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load books from the backend API."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCatalog(query, subject, availability);
    }, 180);
    return () => clearTimeout(timer);
  }, [query, subject, availability, loadCatalog]);

  function handleReset() {
    setQuery("");
    setSubject("all");
    setAvailability("all");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, author, subject, or ISBN..."
            className="pl-9"
            aria-label="Search library catalog"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { value: "all", label: "All Titles" },
              { value: "available", label: "Available Now" },
              { value: "waitlist", label: "Waitlist Queue" },
            ] as const
          ).map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={availability === option.value ? "default" : "outline"}
              onClick={() => setAvailability(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {subjects.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Subject:
          </span>
          <Button
            type="button"
            size="xs"
            variant={subject === "all" ? "secondary" : "ghost"}
            onClick={() => setSubject("all")}
          >
            All
          </Button>
          {subjects.map((item) => (
            <Button
              key={item}
              type="button"
              size="xs"
              variant={subject === item ? "secondary" : "ghost"}
              onClick={() => setSubject(item)}
            >
              {item}
            </Button>
          ))}
        </div>
      )}

      {error && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-medium">Catalog connection unavailable</p>
                <p className="text-xs opacity-90">
                  {error} Make sure Laravel (`php artisan serve`) and MySQL are running.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCatalog(query, subject, availability)}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {!error && loading && (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((slot) => (
            <Card key={slot} className="animate-pulse">
              <CardHeader className="space-y-3">
                <div className="h-44 rounded-lg bg-muted" />
                <div className="h-5 w-3/4 rounded bg-muted" />
                <div className="h-4 w-1/2 rounded bg-muted" />
              </CardHeader>
            </Card>
          ))}
        </div>
      )}

      {!error && !loading && books.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground">
            <p>No works matched your current filters.</p>
            <Button variant="outline" size="sm" onClick={handleReset}>
              Reset Filters
            </Button>
          </CardContent>
        </Card>
      )}

      {!error && !loading && books.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => {
            const isAvailable = book.available_copies > 0;
            const waitlistCount = book.waitlist_count ?? 0;

            return (
              <Card key={book.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{book.subject}</Badge>
                    <Badge variant={isAvailable ? "default" : "secondary"}>
                      {isAvailable
                        ? `Available (${book.available_copies}/${book.total_copies})`
                        : `Waitlist${waitlistCount > 0 ? ` (${waitlistCount} queued)` : ""}`}
                    </Badge>
                  </div>

                  <BookCover
                    src={book.cover_url}
                    title={book.title}
                    className="h-48 w-full"
                  />

                  <div className="space-y-1">
                    <CardTitle className="line-clamp-1">{book.title}</CardTitle>
                    <CardDescription className="line-clamp-1">
                      {book.author}
                      {book.publication_year ? ` · ${book.publication_year}` : ""}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p className="line-clamp-2">
                    {book.description ??
                      "Unified work record grouping editions and live borrowing availability."}
                  </p>
                  <div className="inline-flex items-center gap-1.5 font-medium text-foreground/80">
                    <Layers className="size-3.5" />
                    <span>
                      {book.editions_count}{" "}
                      {book.editions_count === 1 ? "edition" : "editions"} grouped
                    </span>
                  </div>
                </CardContent>

                <CardFooter className="justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {book.open_library_key ?? `ID #${book.id}`}
                  </span>
                  <Link
                    href={`/books/${book.id}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    <BookMarked className="size-3.5" />
                    {isAvailable ? "View & Borrow" : "Join Waitlist"}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
