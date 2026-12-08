"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookMarked, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface CatalogSampleBook {
  id: string;
  title: string;
  author: string;
  subject: string;
  year: number;
  editionsCount: number;
  status: "Available" | "Waitlist";
}

const SAMPLE_BOOKS: CatalogSampleBook[] = [
  {
    id: "OL27448W",
    title: "The Hobbit",
    author: "J. R. R. Tolkien",
    subject: "Fantasy",
    year: 1937,
    editionsCount: 14,
    status: "Available",
  },
  {
    id: "OL82563W",
    title: "Clean Architecture",
    author: "Robert C. Martin",
    subject: "Software Engineering",
    year: 2017,
    editionsCount: 4,
    status: "Available",
  },
  {
    id: "OL45804W",
    title: "Designing Data-Intensive Applications",
    author: "Martin Kleppmann",
    subject: "Computer Science",
    year: 2017,
    editionsCount: 3,
    status: "Waitlist",
  },
];

export default function CatalogPreview() {
  const [query, setQuery] = useState("");

  const filteredBooks = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return SAMPLE_BOOKS;

    return SAMPLE_BOOKS.filter(
      (book) =>
        book.title.toLowerCase().includes(normalized) ||
        book.author.toLowerCase().includes(normalized) ||
        book.subject.toLowerCase().includes(normalized)
    );
  }, [query]);

  return (
    <div className="space-y-6">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search sample works by title, author, or subject..."
          className="pl-9"
          aria-label="Filter catalog preview"
        />
      </div>

      {filteredBooks.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No sample works matched &ldquo;{query}&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {filteredBooks.map((book) => (
            <Card key={book.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="outline">{book.subject}</Badge>
                  <Badge
                    variant={
                      book.status === "Available" ? "default" : "secondary"
                    }
                  >
                    {book.status}
                  </Badge>
                </div>
                <CardTitle className="pt-2">{book.title}</CardTitle>
                <CardDescription>
                  {book.author} · First published {book.year}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Unified Work View ({book.editionsCount} editions grouped)
              </CardContent>
              <CardFooter className="justify-between">
                <span className="text-xs text-muted-foreground">{book.id}</span>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <BookMarked className="size-3.5" />
                  {book.status === "Available" ? "Borrow" : "Join Waitlist"}
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
