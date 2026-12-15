"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BellRing,
  BookOpen,
  BookPlus,
  CheckCircle2,
  Download,
  Inbox,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  type Book,
  type BorrowRequest,
  type ContactInquiry,
  type OpenLibrarySearchResult,
  createBook,
  deleteBook,
  fetchAllLoans,
  fetchBooks,
  fetchContactInquiries,
  getStoredUserSnapshot,
  isAdminUser,
  returnBorrowRequest,
  runDueDateReminders,
  searchOpenLibrary,
  subscribeToAuth,
  updateBook,
  updateContactInquiryStatus,
} from "@/lib/api";

type ManageTab = "catalog" | "loans" | "inquiries";

interface BookFormState {
  title: string;
  author: string;
  subject: string;
  publication_year: string;
  editions_count: string;
  isbn: string;
  open_library_key: string;
  cover_url: string;
  description: string;
  total_copies: string;
}

const EMPTY_FORM: BookFormState = {
  title: "",
  author: "",
  subject: "Computer Science",
  publication_year: "",
  editions_count: "1",
  isbn: "",
  open_library_key: "",
  cover_url: "",
  description: "",
  total_copies: "2",
};

export default function ManagePage() {
  const user = useSyncExternalStore(
    subscribeToAuth,
    getStoredUserSnapshot,
    () => null
  );

  const [tab, setTab] = useState<ManageTab>("catalog");
  const [books, setBooks] = useState<Book[]>([]);
  const [loans, setLoans] = useState<BorrowRequest[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<BookFormState>(EMPTY_FORM);

  const [olQuery, setOlQuery] = useState("");
  const [olResults, setOlResults] = useState<OpenLibrarySearchResult[]>([]);
  const [searchingOl, setSearchingOl] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const canManage = isAdminUser(user);

  const reloadAll = useCallback(async () => {
    if (!canManage) {
      setLoading(false);
      return;
    }
    try {
      const [booksData, loansData, inquiryData] = await Promise.all([
        fetchBooks(),
        fetchAllLoans(),
        fetchContactInquiries(),
      ]);
      setBooks(booksData.books);
      setLoans(loansData.borrow_requests);
      setInquiries(inquiryData.inquiries);
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to load management data.",
      });
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    if (!canManage) {
      return;
    }
    let cancelled = false;

    Promise.all([fetchBooks(), fetchAllLoans(), fetchContactInquiries()])
      .then(([booksData, loansData, inquiryData]) => {
        if (cancelled) return;
        setBooks(booksData.books);
        setLoans(loansData.borrow_requests);
        setInquiries(inquiryData.inquiries);
      })
      .catch((err) => {
        if (cancelled) return;
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Failed to load management data.",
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
  }, [canManage]);

  function startEdit(book: Book) {
    setEditingId(book.id);
    setForm({
      title: book.title,
      author: book.author,
      subject: book.subject,
      publication_year: book.publication_year
        ? String(book.publication_year)
        : "",
      editions_count: String(book.editions_count ?? 1),
      isbn: book.isbn ?? "",
      open_library_key: book.open_library_key ?? "",
      cover_url: book.cover_url ?? "",
      description: book.description ?? "",
      total_copies: String(book.total_copies ?? 1),
    });
    setFeedback(null);
  }

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSaveBook(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);

    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      subject: form.subject.trim() || "General",
      publication_year: form.publication_year.trim()
        ? Number.parseInt(form.publication_year, 10)
        : null,
      editions_count: Math.max(
        1,
        Number.parseInt(form.editions_count || "1", 10) || 1
      ),
      isbn: form.isbn.trim() || null,
      open_library_key: form.open_library_key.trim() || null,
      cover_url: form.cover_url.trim() || null,
      description: form.description.trim() || null,
      total_copies: Math.max(
        1,
        Number.parseInt(form.total_copies || "1", 10) || 1
      ),
    };

    try {
      const res = editingId
        ? await updateBook(editingId, payload)
        : await createBook(payload);
      setFeedback({ type: "success", text: res.message });
      resetForm();
      await reloadAll();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to save book.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteBook(id: number) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await deleteBook(id);
      setFeedback({ type: "success", text: res.message });
      if (editingId === id) {
        resetForm();
      }
      await reloadAll();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to delete book.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenLibrarySearch(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (olQuery.trim().length < 2) {
      setFeedback({
        type: "error",
        text: "Enter at least 2 characters to search OpenLibrary.org.",
      });
      return;
    }

    setSearchingOl(true);
    setFeedback(null);
    try {
      const res = await searchOpenLibrary(olQuery);
      setOlResults(res.results);
      if (res.results.length === 0) {
        setFeedback({
          type: "error",
          text: "No matching works found on OpenLibrary.org.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to search OpenLibrary.org.",
      });
    } finally {
      setSearchingOl(false);
    }
  }

  async function handleImportBook(item: OpenLibrarySearchResult) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await createBook({
        open_library_key: item.open_library_key,
        isbn: item.isbn,
        title: item.title,
        author: item.author,
        subject: item.subject,
        publication_year: item.publication_year,
        editions_count: item.editions_count,
        cover_url: item.cover_url,
        description: `Imported from OpenLibrary.org (${item.editions_count} grouped editions).`,
        total_copies: 2,
      });
      setFeedback({
        type: "success",
        text: `Imported "${res.book.title}" into your MySQL catalog.`,
      });
      await reloadAll();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to import book.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkReturned(loanId: number) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await returnBorrowRequest(loanId);
      const promotedInfo = res.promoted_request?.user
        ? ` Auto-promoted ${res.promoted_request.user.name} (${res.promoted_request.user.email}) and created a waitlist alert.`
        : "";
      setFeedback({ type: "success", text: `${res.message}${promotedInfo}` });
      await reloadAll();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to update loan.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleInquiry(inquiry: ContactInquiry) {
    setBusy(true);
    setFeedback(null);
    const nextStatus = inquiry.status === "open" ? "resolved" : "open";
    try {
      const res = await updateContactInquiryStatus(inquiry.id, nextStatus);
      setFeedback({ type: "success", text: res.message });
      await reloadAll();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to update inquiry.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRunReminders() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await runDueDateReminders();
      setFeedback({ type: "success", text: res.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to run due-date reminders.",
      });
    } finally {
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle>Catalog & Loan Management</CardTitle>
            <CardDescription>
              Sign in with the library administrator account to manage catalog
              records, import works from OpenLibrary.org, process loans, and
              review inquiries.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login" className={buttonVariants({ variant: "default" })}>
              Sign In to Continue
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <Card className="border-destructive/30">
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <ShieldAlert className="size-5" />
            </div>
            <CardTitle>Administrator Access Only</CardTitle>
            <CardDescription>
              Signed in as {user.name} ({user.email}). Managing catalog
              records, patron loan queues, and support inquiries is restricted
              to the single library administrator account.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link href="/#catalog" className={buttonVariants({ variant: "default" })}>
              Browse Catalog
            </Link>
            <Link href="/my-books" className={buttonVariants({ variant: "outline" })}>
              Go to My Books
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <Badge variant="secondary">Librarian & Catalog Workspace</Badge>
          <h1 className="text-3xl font-bold tracking-tight">
            Manage Catalog & Loans
          </h1>
          <p className="text-sm text-muted-foreground">
            Add or edit books, import works from OpenLibrary.org, process returns
            to trigger waitlist promotion, and resolve inquiries.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={tab === "catalog" ? "default" : "outline"}
            size="sm"
            onClick={() => setTab("catalog")}
          >
            <BookOpen className="size-4" />
            Catalog ({books.length})
          </Button>
          <Button
            variant={tab === "loans" ? "default" : "outline"}
            size="sm"
            onClick={() => setTab("loans")}
          >
            <RotateCcw className="size-4" />
            Loans & Waitlists ({loans.length})
          </Button>
          <Button
            variant={tab === "inquiries" ? "default" : "outline"}
            size="sm"
            onClick={() => setTab("inquiries")}
          >
            <Inbox className="size-4" />
            Inquiries ({inquiries.length})
          </Button>
        </div>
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

      {tab === "catalog" && (
        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Download className="size-4" />
                Import from OpenLibrary.org API
              </CardTitle>
              <CardDescription>
                Search live OpenLibrary.org works and import clean unified records
                directly into your database.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={handleOpenLibrarySearch}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={olQuery}
                    onChange={(event) => setOlQuery(event.target.value)}
                    placeholder="Search OpenLibrary.org by title, author, or ISBN..."
                    className="pl-9"
                  />
                </div>
                <Button type="submit" disabled={searchingOl}>
                  {searchingOl ? "Searching..." : "Search OpenLibrary"}
                </Button>
              </form>

              {olResults.length > 0 && (
                <div className="grid gap-3 md:grid-cols-2">
                  {olResults.map((item, idx) => (
                    <div
                      key={`${item.open_library_key ?? item.title}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <BookCover
                          src={item.cover_url}
                          title={item.title}
                          className="h-16 w-12 shrink-0"
                        />
                        <div className="space-y-0.5">
                          <p className="line-clamp-1 text-sm font-medium">
                            {item.title}
                          </p>
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            {item.author}
                            {item.publication_year
                              ? ` · ${item.publication_year}`
                              : ""}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {item.subject} · {item.editions_count} editions
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={
                          busy ||
                          Boolean(
                            item.open_library_key &&
                              books.some(
                                (existing) =>
                                  existing.open_library_key ===
                                  item.open_library_key
                              )
                          )
                        }
                        onClick={() => void handleImportBook(item)}
                      >
                        {item.open_library_key &&
                        books.some(
                          (existing) =>
                            existing.open_library_key === item.open_library_key
                        )
                          ? "Imported"
                          : "Import"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="h-fit lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <BookPlus className="size-4" />
                  {editingId ? "Edit Book Record" : "Add Book Manually"}
                </CardTitle>
                <CardDescription>
                  {editingId
                    ? "Update catalog details or copy count."
                    : "Create a new work record in MySQL."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveBook} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="book-title">Title</Label>
                    <Input
                      id="book-title"
                      required
                      value={form.title}
                      onChange={(e) =>
                        setForm({ ...form, title: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="book-author">Author</Label>
                    <Input
                      id="book-author"
                      required
                      value={form.author}
                      onChange={(e) =>
                        setForm({ ...form, author: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="book-subject">Subject</Label>
                      <Input
                        id="book-subject"
                        required
                        value={form.subject}
                        onChange={(e) =>
                          setForm({ ...form, subject: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="book-copies">Total Copies</Label>
                      <Input
                        id="book-copies"
                        type="number"
                        min={1}
                        required
                        value={form.total_copies}
                        onChange={(e) =>
                          setForm({ ...form, total_copies: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="book-year">Publish Year</Label>
                      <Input
                        id="book-year"
                        type="number"
                        value={form.publication_year}
                        onChange={(e) =>
                          setForm({ ...form, publication_year: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="book-editions">Editions Grouped</Label>
                      <Input
                        id="book-editions"
                        type="number"
                        min={1}
                        value={form.editions_count}
                        onChange={(e) =>
                          setForm({ ...form, editions_count: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="book-isbn">ISBN</Label>
                      <Input
                        id="book-isbn"
                        value={form.isbn}
                        onChange={(e) =>
                          setForm({ ...form, isbn: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="book-olkey">OpenLibrary Key</Label>
                      <Input
                        id="book-olkey"
                        placeholder="e.g. OL27448W"
                        value={form.open_library_key}
                        onChange={(e) =>
                          setForm({ ...form, open_library_key: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="book-cover">Cover URL</Label>
                    <Input
                      id="book-cover"
                      type="url"
                      placeholder="https://covers.openlibrary.org/..."
                      value={form.cover_url}
                      onChange={(e) =>
                        setForm({ ...form, cover_url: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="book-desc">Description</Label>
                    <textarea
                      id="book-desc"
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm({ ...form, description: e.target.value })
                      }
                      className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button type="submit" disabled={busy} className="flex-1">
                      {busy
                        ? "Saving..."
                        : editingId
                          ? "Update Book"
                          : "Add Book"}
                    </Button>
                    {editingId && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={resetForm}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="text-lg">
                  Catalog Records ({books.length})
                </CardTitle>
                <CardDescription>
                  Live database works synced with the public catalog.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {loading ? (
                  <p className="text-sm text-muted-foreground">Loading...</p>
                ) : books.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No catalog records yet.
                  </p>
                ) : (
                  books.map((book) => (
                    <div
                      key={book.id}
                      className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-0.5">
                        <Link
                          href={`/books/${book.id}`}
                          className="text-sm font-medium hover:underline"
                        >
                          {book.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {book.author} · {book.subject}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Badge variant="outline">
                            {book.available_copies}/{book.total_copies} available
                          </Badge>
                          {(book.waitlist_count ?? 0) > 0 && (
                            <Badge variant="secondary">
                              {book.waitlist_count} waitlisted
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => startEdit(book)}
                        >
                          <Pencil className="size-3" />
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => void handleDeleteBook(book.id)}
                        >
                          <Trash2 className="size-3" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "loans" && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Active Loans & Waitlist Queue</CardTitle>
              <CardDescription>
                Marking an active loan as returned automatically promotes
                waitlist #1 and issues an unread alert to that patron.
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void handleRunReminders()}
            >
              <BellRing className="size-3.5" />
              Run Due-Date Reminders
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {loans.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No borrow or waitlist records yet.
              </p>
            ) : (
              loans.map((loan) => (
                <div
                  key={loan.id}
                  className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/books/${loan.book_id}`}
                        className="text-sm font-medium hover:underline"
                      >
                        {loan.book?.title ?? `Book #${loan.book_id}`}
                      </Link>
                      <Badge
                        variant={
                          loan.status === "borrowed"
                            ? "default"
                            : loan.status === "waitlisted"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {loan.status === "waitlisted"
                          ? `waitlist #${loan.waitlist_position}`
                          : loan.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Patron: {loan.user?.name ?? `User #${loan.user_id}`} (
                      {loan.user?.email ?? "N/A"})
                    </p>
                  </div>

                  {loan.status === "borrowed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleMarkReturned(loan.id)}
                    >
                      <RotateCcw className="size-3.5" />
                      Mark Returned
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "inquiries" && (
        <Card>
          <CardHeader>
            <CardTitle>Patron Support Inquiries</CardTitle>
            <CardDescription>
              Messages submitted from the Contact page saved in MySQL.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {inquiries.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No inquiries submitted yet.
              </p>
            ) : (
              inquiries.map((inquiry) => (
                <div key={inquiry.id} className="space-y-2 rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{inquiry.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        From {inquiry.name} ({inquiry.email})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          inquiry.status === "open" ? "default" : "outline"
                        }
                      >
                        {inquiry.status}
                      </Badge>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleToggleInquiry(inquiry)}
                      >
                        {inquiry.status === "open" ? "Mark Resolved" : "Reopen"}
                      </Button>
                    </div>
                  </div>
                  <Separator />
                  <p className="text-sm text-foreground/90">{inquiry.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
