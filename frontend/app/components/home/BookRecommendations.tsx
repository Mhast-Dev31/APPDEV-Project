"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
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
import {
  type RecommendationsResponse,
  fetchRecommendations,
} from "@/lib/api";

const SAMPLE_PROMPTS = [
  "Available software architecture books",
  "Classic fiction to read next",
  "Recommend based on my reading log",
];

export default function BookRecommendations() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendationsResponse | null>(null);

  async function requestSuggestions(nextQuery: string) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRecommendations(nextQuery);
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load recommendations."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void requestSuggestions(prompt);
  }

  return (
    <Card className="border-primary/20 bg-primary/[0.02]">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-xl">
              <Sparkles className="size-4 text-primary" />
              AI Book Recommendations & Discovery
            </CardTitle>
            <CardDescription>
              Describe what you want to read in plain English, or match titles
              against your Reading Log and live availability.
            </CardDescription>
          </div>
          {result && (
            <Badge variant="secondary">
              {result.source === "gemini" ? "Gemini AI" : "Smart Catalog Match"}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <Input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="e.g. Recommend a beginner-friendly distributed systems book available now"
            aria-label="Ask for book recommendations"
          />
          <Button type="submit" disabled={loading}>
            <Sparkles className="size-4" />
            {loading ? "Finding picks..." : "Get Recommendations"}
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Try:</span>
          {SAMPLE_PROMPTS.map((sample) => (
            <Button
              key={sample}
              type="button"
              size="xs"
              variant="outline"
              disabled={loading}
              onClick={() => {
                setPrompt(sample);
                void requestSuggestions(sample);
              }}
            >
              {sample}
            </Button>
          ))}
        </div>

        {error && (
          <p className="text-sm text-destructive" role="status">
            {error}
          </p>
        )}

        {result && (
          <div className="space-y-4 pt-2">
            <p className="text-sm text-muted-foreground">{result.summary}</p>
            <div className="grid gap-4 md:grid-cols-3">
              {result.recommendations.map(({ book, reason }) => (
                <Card key={book.id} size="sm" className="flex flex-col justify-between">
                  <CardHeader className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline">{book.subject}</Badge>
                      <Badge
                        variant={
                          book.available_copies > 0 ? "default" : "secondary"
                        }
                      >
                        {book.available_copies > 0
                          ? `${book.available_copies} available`
                          : "Waitlist"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 pt-1">
                      <BookCover
                        src={book.cover_url}
                        title={book.title}
                        className="h-16 w-12 shrink-0"
                      />
                      <div>
                        <CardTitle className="line-clamp-1 text-sm">
                          {book.title}
                        </CardTitle>
                        <CardDescription className="line-clamp-1 text-xs">
                          {book.author}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    {reason}
                  </CardContent>
                  <CardFooter>
                    <Link
                      href={`/books/${book.id}`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "xs",
                        className: "w-full",
                      })}
                    >
                      Open Work
                      <ArrowRight className="size-3" />
                    </Link>
                  </CardFooter>
                </Card>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
