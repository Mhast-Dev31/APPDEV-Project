"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  BookMarked,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Layers,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import BookCover from "@/app/components/books/BookCover";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  type Book,
  type BookSummaryResponse,
  type BorrowRequest,
  type ReadingLog,
  type ReadingShelf,
  borrowBook,
  cancelWaitlistRequest,
  fetchBookDetail,
  fetchBookSummary,
  getStoredUserSnapshot,
  returnBorrowRequest,
  saveReadingLog,
  subscribeToAuth,
} from "@/lib/api";

const SHELF_OPTIONS: { value: ReadingShelf; label: string }[] = [
  { value: "want_to_read", label: "Want to Read" },
  { value: "currently_reading", label: "Currently Reading" },
  { value: "already_read", label: "Already Read" },
];

function BookDetailContent() {
  const params = useParams<{ id: string }>();
  const bookId = params?.id;
  const user = useSyncExternalStore(
    subscribeToAuth,
    getStoredUserSnapshot,
    () => null
  );

  const [book, setBook] = useState<Book | null>(null);
  const [waitlistCount, setWaitlistCount] = useState(0);
  const [userBorrow, setUserBorrow] = useState<BorrowRequest | null>(null);
  const [readingLog, setReadingLog] = useState<ReadingLog | null>(null);
  const [selectedShelf, setSelectedShelf] =
    useState<ReadingShelf>("want_to_read");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [bookSummary, setBookSummary] = useState<BookSummaryResponse | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadBook = useCallback(async () => {
    if (!bookId) return;
    try {
      const data = await fetchBookDetail(bookId);
      setBook(data.book);
      setWaitlistCount(data.waitlist_count);
      setUserBorrow(data.user_borrow);
      setReadingLog(data.user_reading_log);
      if (data.user_reading_log) {
        setSelectedShelf(data.user_reading_log.shelf);
      }
      setFeedback((prev) => (prev?.type === "error" ? null : prev));
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load book details.",
      });
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    if (!bookId) return;
    let cancelled = false;

    fetchBookDetail(bookId)
      .then((data) => {
        if (cancelled) return;
        setBook(data.book);
        setWaitlistCount(data.waitlist_count);
        setUserBorrow(data.user_borrow);
        setReadingLog(data.user_reading_log);
        if (data.user_reading_log) {
          setSelectedShelf(data.user_reading_log.shelf);
        }
        setFeedback((prev) => (prev?.type === "error" ? null : prev));
      })
      .catch((err) => {
        if (cancelled) return;
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to load book details.",
        });
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bookId, user]);

  async function handleBorrow() {
    if (!book) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await borrowBook(book.id);
      setFeedback({ type: "success", text: res.message });
      await loadBook();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to borrow book.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleReturn() {
    if (!userBorrow) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await returnBorrowRequest(userBorrow.id);
      setFeedback({ type: "success", text: res.message });
      await loadBook();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to return book.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelWaitlist() {
    if (!userBorrow) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await cancelWaitlistRequest(userBorrow.id);
      setFeedback({ type: "success", text: res.message });
      await loadBook();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to leave waitlist.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveShelf() {
    if (!book) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await saveReadingLog({
        book_id: book.id,
        shelf: selectedShelf,
        current_page: readingLog?.current_page ?? 0,
        total_pages: readingLog?.total_pages ?? null,
        notes: readingLog?.notes ?? null,
      });
      setReadingLog(res.reading_log);
      setFeedback({
        type: "success",
        text: "Saved to your personal reading log.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Unable to save reading log.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateSummary() {
    if (!book) return;
    setSummaryLoading(true);
    setFeedback(null);
    try {
      const data = await fetchBookSummary(book.id);
      setBookSummary(data);
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to generate book overview.",
      });
    } finally {
      setSummaryLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <Card className="animate-pulse">
          <CardHeader className="h-64" />
        </Card>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-12 sm:px-6">
        <Link
          href="/#catalog"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to Catalog
        </Link>
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {feedback?.text ?? "Book record not found."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const isAvailable = book.available_copies > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <Link
        href="/#catalog"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to Catalog
      </Link>

      <div className="grid gap-8 md:grid-cols-3">
        <Card className="h-fit md:col-span-1">
          <CardContent className="space-y-4 pt-6">
            <BookCover
              src={book.cover_url}
              title={book.title}
              className="aspect-3/4 w-full"
            />
            <Separator />
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Subject</dt>
                <dd className="font-medium">{book.subject}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">First Published</dt>
                <dd className="font-medium">{book.publication_year ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Grouped Editions</dt>
                <dd className="font-medium">{book.editions_count}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">ISBN</dt>
                <dd className="font-mono">{book.isbn ?? "N/A"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">OpenLibrary Key</dt>
                <dd className="font-mono">{book.open_library_key ?? "Local"}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-6 md:col-span-2">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isAvailable ? "default" : "secondary"}>
                {isAvailable
                  ? `Available (${book.available_copies} of ${book.total_copies} copies)`
                  : `All Copies Checked Out (${waitlistCount} waitlisted)`}
              </Badge>
              <Badge variant="outline" className="gap-1">
                <Layers className="size-3" />
                Unified Work View
              </Badge>
            </div>

            <h1 className="text-3xl font-bold tracking-tight">{book.title}</h1>
            <p className="text-base text-muted-foreground">by {book.author}</p>
            <p className="text-sm leading-relaxed text-foreground/90">
              {book.description ??
                "No synopsis available yet. Use Manage Catalog to enrich this work."}
            </p>
          </div>

          {feedback && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${
                feedback.type === "error"
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              }`}
            >
              {feedback.type === "error" ? (
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookMarked className="size-4" />
                Borrowing & Smart Waitlist
              </CardTitle>
              <CardDescription>
                {isAvailable
                  ? "Instant 14-day digital lending with one-click returns."
                  : "All copies are currently loaned. Join the queue for automatic checkout when a copy returns."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!user ? (
                <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">
                    Sign in to borrow this title, join the waitlist, or track your
                    reading log.
                  </p>
                  <Link
                    href="/login"
                    className={buttonVariants({ variant: "default", size: "sm" })}
                  >
                    Sign In to Continue
                  </Link>
                </div>
              ) : userBorrow?.status === "borrowed" ? (
                <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 text-sm">
                    <p className="font-medium">
                      Currently borrowed by you
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3.5" />
                      Due{" "}
                      {userBorrow.due_at
                        ? new Date(userBorrow.due_at).toLocaleDateString()
                        : "in 14 days"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleReturn} disabled={busy}>
                      <RotateCcw className="size-4" />
                      {busy ? "Processing..." : "Return Book"}
                    </Button>
                    <Link
                      href="/my-books"
                      className={buttonVariants({ variant: "outline" })}
                    >
                      My Books
                    </Link>
                  </div>
                </div>
              ) : userBorrow?.status === "waitlisted" ? (
                <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 text-sm">
                    <p className="flex items-center gap-1.5 font-medium">
                      <BellRing className="size-4 text-primary" />
                      Waitlist Position #{userBorrow.waitlist_position}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      You will be auto-promoted and alerted as soon as a copy is
                      returned.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleCancelWaitlist}
                    disabled={busy}
                  >
                    {busy ? "Updating..." : "Leave Waitlist"}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <Button onClick={handleBorrow} disabled={busy} size="lg">
                    {busy
                      ? "Submitting..."
                      : isAvailable
                        ? "Borrow for 14 Days"
                        : "Join Smart Waitlist"}
                  </Button>
                  {!isAvailable && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <BellRing className="size-3.5" />
                      Auto-promotes when the active copy is returned
                    </span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookmarkCheck className="size-4" />
                Personal Reading Log
              </CardTitle>
              <CardDescription>
                Save this work to your personal shelf and track progress in My
                Books.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!user ? (
                <p className="text-sm text-muted-foreground">
                  Sign in to organize this book into your Reading Log shelves.
                </p>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="reading-shelf">Shelf Status</Label>
                    <select
                      id="reading-shelf"
                      value={selectedShelf}
                      onChange={(event) =>
                        setSelectedShelf(event.target.value as ReadingShelf)
                      }
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {SHELF_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleSaveShelf}
                    disabled={busy}
                  >
                    {readingLog ? "Update Shelf" : "Add to Reading Log"}
                  </Button>
                  {readingLog && (
                    <Link
                      href="/my-books"
                      className={buttonVariants({ variant: "ghost" })}
                    >
                      Edit Progress
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Sparkles className="size-4 text-primary" />
                    Reader Overview & Highlights
                  </CardTitle>
                  <CardDescription>
                    Generate quick reading takeaways and lending notes for this
                    work.
                  </CardDescription>
                </div>
                {bookSummary && (
                  <Badge variant="secondary">
                    {bookSummary.source === "gemini"
                      ? "Gemini AI"
                      : "Catalog Summary"}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {bookSummary ? (
                <div className="space-y-3 text-sm">
                  <p className="text-foreground/90">{bookSummary.overview}</p>
                  {bookSummary.highlights.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                      {bookSummary.highlights.map((point, index) => (
                        <li key={index}>{point}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <Button
                  variant="outline"
                  onClick={handleGenerateSummary}
                  disabled={summaryLoading}
                >
                  <Sparkles className="size-4" />
                  {summaryLoading
                    ? "Generating overview..."
                    : "Generate Reader Overview"}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function BookDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <Card className="animate-pulse">
            <CardHeader className="h-64" />
          </Card>
        </div>
      }
    >
      <BookDetailContent />
    </Suspense>
  );
}
