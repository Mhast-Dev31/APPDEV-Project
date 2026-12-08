"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  BellRing,
  BookMarked,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock,
  RotateCcw,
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
  type BorrowRequest,
  type ReadingLog,
  type ReadingShelf,
  type UserNotification,
  cancelWaitlistRequest,
  deleteReadingLog,
  fetchMyBorrows,
  fetchNotifications,
  fetchReadingLogs,
  getStoredUserSnapshot,
  markAllNotificationsRead,
  markNotificationRead,
  returnBorrowRequest,
  subscribeToAuth,
  updateReadingLog,
} from "@/lib/api";

const SHELF_LABELS: Record<ReadingShelf, string> = {
  want_to_read: "Want to Read",
  currently_reading: "Currently Reading",
  already_read: "Already Read",
};

function ReadingLogRow({
  log,
  onSave,
  onDelete,
  busyId,
}: {
  log: ReadingLog;
  onSave: (
    id: number,
    payload: {
      shelf: ReadingShelf;
      current_page: number;
      total_pages: number | null;
      notes: string | null;
    }
  ) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  busyId: number | null;
}) {
  const [shelf, setShelf] = useState<ReadingShelf>(log.shelf);
  const [currentPage, setCurrentPage] = useState(String(log.current_page ?? 0));
  const [totalPages, setTotalPages] = useState(
    log.total_pages ? String(log.total_pages) : ""
  );
  const [notes, setNotes] = useState(log.notes ?? "");

  const parsedCurrent = Math.max(0, Number.parseInt(currentPage || "0", 10) || 0);
  const parsedTotal =
    totalPages.trim() !== ""
      ? Math.max(1, Number.parseInt(totalPages, 10) || 1)
      : null;

  const progressPercent =
    parsedTotal && parsedTotal > 0
      ? Math.min(100, Math.round((parsedCurrent / parsedTotal) * 100))
      : null;

  const isBusy = busyId === log.id;

  return (
    <Card>
      <CardContent className="grid gap-4 pt-6 md:grid-cols-[96px_1fr]">
        <BookCover
          src={log.book?.cover_url ?? null}
          title={log.book?.title ?? "Book"}
          className="h-32 w-24"
        />

        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <Link
                href={`/books/${log.book_id}`}
                className="font-semibold hover:underline"
              >
                {log.book?.title ?? `Work #${log.book_id}`}
              </Link>
              <p className="text-xs text-muted-foreground">
                {log.book?.author ?? "Unknown author"}
              </p>
            </div>
            <Badge variant="outline">{SHELF_LABELS[shelf]}</Badge>
          </div>

          {progressPercent !== null && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Reading Progress</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor={`shelf-${log.id}`}>Shelf</Label>
              <select
                id={`shelf-${log.id}`}
                value={shelf}
                onChange={(event) => setShelf(event.target.value as ReadingShelf)}
                className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {Object.entries(SHELF_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor={`page-${log.id}`}>Current Page</Label>
              <Input
                id={`page-${log.id}`}
                type="number"
                min={0}
                value={currentPage}
                onChange={(event) => setCurrentPage(event.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor={`total-${log.id}`}>Total Pages</Label>
              <Input
                id={`total-${log.id}`}
                type="number"
                min={1}
                placeholder="Optional"
                value={totalPages}
                onChange={(event) => setTotalPages(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor={`notes-${log.id}`}>Personal Notes</Label>
            <Input
              id={`notes-${log.id}`}
              type="text"
              placeholder="Add key takeaways or bookmark notes..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={isBusy}
              onClick={() =>
                void onSave(log.id, {
                  shelf,
                  current_page: parsedCurrent,
                  total_pages: parsedTotal,
                  notes: notes.trim() || null,
                })
              }
            >
              {isBusy ? "Saving..." : "Save Progress"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={isBusy}
              onClick={() => void onDelete(log.id)}
            >
              <Trash2 className="size-3.5" />
              Remove
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MyBooksPage() {
  const user = useSyncExternalStore(
    subscribeToAuth,
    getStoredUserSnapshot,
    () => null
  );

  const [borrows, setBorrows] = useState<BorrowRequest[]>([]);
  const [logs, setLogs] = useState<ReadingLog[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [shelfFilter, setShelfFilter] = useState<ReadingShelf | "all">("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const refreshDashboard = useCallback(async () => {
    try {
      const [borrowData, logData, alertData] = await Promise.all([
        fetchMyBorrows(),
        fetchReadingLogs(),
        fetchNotifications(),
      ]);
      setBorrows(borrowData.borrow_requests);
      setLogs(logData.reading_logs);
      setNotifications(alertData.notifications);
      setUnreadCount(alertData.unread_count);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to load My Books.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    Promise.all([fetchMyBorrows(), fetchReadingLogs(), fetchNotifications()])
      .then(([borrowData, logData, alertData]) => {
        if (cancelled) return;
        setBorrows(borrowData.borrow_requests);
        setLogs(logData.reading_logs);
        setNotifications(alertData.notifications);
        setUnreadCount(alertData.unread_count);
      })
      .catch((err) => {
        if (cancelled) return;
        setFeedback({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to load My Books.",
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
  }, [user]);

  const activeLoans = useMemo(
    () => borrows.filter((item) => item.status === "borrowed"),
    [borrows]
  );
  const waitlistedLoans = useMemo(
    () => borrows.filter((item) => item.status === "waitlisted"),
    [borrows]
  );
  const pastLoans = useMemo(
    () =>
      borrows.filter(
        (item) => item.status === "returned" || item.status === "cancelled"
      ),
    [borrows]
  );

  const filteredLogs = useMemo(() => {
    if (shelfFilter === "all") return logs;
    return logs.filter((item) => item.shelf === shelfFilter);
  }, [logs, shelfFilter]);

  async function handleReturn(borrowId: number) {
    setBusyId(borrowId);
    setFeedback(null);
    try {
      const res = await returnBorrowRequest(borrowId);
      setFeedback({ type: "success", text: res.message });
      await refreshDashboard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to return book.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelWaitlist(borrowId: number) {
    setBusyId(borrowId);
    setFeedback(null);
    try {
      const res = await cancelWaitlistRequest(borrowId);
      setFeedback({ type: "success", text: res.message });
      await refreshDashboard();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to leave waitlist.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkRead(notificationId: number) {
    setBusyId(notificationId);
    try {
      await markNotificationRead(notificationId);
      await refreshDashboard();
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    setBusyId(-1);
    try {
      await markAllNotificationsRead();
      await refreshDashboard();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveLog(
    logId: number,
    payload: {
      shelf: ReadingShelf;
      current_page: number;
      total_pages: number | null;
      notes: string | null;
    }
  ) {
    setBusyId(logId);
    setFeedback(null);
    try {
      const res = await updateReadingLog(logId, payload);
      setFeedback({ type: "success", text: res.message });
      await refreshDashboard();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Unable to update reading log.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteLog(logId: number) {
    setBusyId(logId);
    setFeedback(null);
    try {
      const res = await deleteReadingLog(logId);
      setFeedback({ type: "success", text: res.message });
      await refreshDashboard();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Unable to remove reading log.",
      });
    } finally {
      setBusyId(null);
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle>My Books & Smart Alerts</CardTitle>
            <CardDescription>
              Sign in to view your borrowed titles, waitlist positions, automatic
              promotion alerts, and personal reading shelves.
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

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <Badge variant="secondary">Unified Patron Shelf</Badge>
          <h1 className="text-3xl font-bold tracking-tight">
            My Books & Smart Alerts
          </h1>
          <p className="text-sm text-muted-foreground">
            Track active 14-day loans, waitlist auto-promotions, and reading
            progress in one place.
          </p>
        </div>
        <Link href="/#catalog" className={buttonVariants({ variant: "outline" })}>
          Browse More Books
        </Link>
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

      <section id="alerts" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="size-5 text-primary" />
            <h2 className="text-xl font-semibold tracking-tight">
              Smart Waitlist & Loan Alerts
            </h2>
            {unreadCount > 0 && <Badge>{unreadCount} unread</Badge>}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={busyId === -1}
              onClick={handleMarkAllRead}
            >
              <Check className="size-3.5" />
              Mark All Read
            </Button>
          )}
        </div>

        {loading ? (
          <Card className="animate-pulse">
            <CardContent className="h-24" />
          </Card>
        ) : notifications.length === 0 ? (
          <Card>
            <CardContent className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Bell className="size-4" />
              <span>
                No alerts yet. Joining waitlists or borrowing books creates real-time
                activity alerts here.
              </span>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {notifications.map((alert) => {
              const isPromotion = alert.type === "waitlist_promoted";
              return (
                <Card
                  key={alert.id}
                  className={
                    !alert.is_read
                      ? "border-primary/40 bg-primary/5"
                      : "opacity-85"
                  }
                >
                  <CardContent className="flex items-start justify-between gap-3 pt-5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            isPromotion
                              ? "default"
                              : alert.is_read
                                ? "outline"
                                : "secondary"
                          }
                        >
                          {isPromotion ? "Auto-Promoted" : alert.type.replace("_", " ")}
                        </Badge>
                        {!alert.is_read && (
                          <span className="text-xs font-medium text-primary">
                            Unread
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium">{alert.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {alert.message}
                      </p>
                      {alert.book && (
                        <Link
                          href={`/books/${alert.book.id}`}
                          className="inline-block pt-1 text-xs font-medium text-primary hover:underline"
                        >
                          Open work page
                        </Link>
                      )}
                    </div>
                    {!alert.is_read && (
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={busyId === alert.id}
                        onClick={() => void handleMarkRead(alert.id)}
                      >
                        Mark read
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <Separator />

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookMarked className="size-5" />
          <h2 className="text-xl font-semibold tracking-tight">
            Active Loans & Waitlist Queue
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Checked Out ({activeLoans.length})
              </CardTitle>
              <CardDescription>
                Returning a title automatically checks it out to the next queued
                waitlist patron.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeLoans.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active borrowed copies.
                </p>
              ) : (
                activeLoans.map((loan) => (
                  <div
                    key={loan.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="space-y-0.5">
                      <Link
                        href={`/books/${loan.book_id}`}
                        className="text-sm font-medium hover:underline"
                      >
                        {loan.book?.title ?? `Book #${loan.book_id}`}
                      </Link>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-3" />
                        Due{" "}
                        {loan.due_at
                          ? new Date(loan.due_at).toLocaleDateString()
                          : "in 14 days"}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === loan.id}
                      onClick={() => void handleReturn(loan.id)}
                    >
                      <RotateCcw className="size-3.5" />
                      {busyId === loan.id ? "Returning..." : "Return"}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Waitlist Queue ({waitlistedLoans.length})
              </CardTitle>
              <CardDescription>
                When an active loan is returned, position #1 is automatically
                promoted.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {waitlistedLoans.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  You are not waiting on any books right now.
                </p>
              ) : (
                waitlistedLoans.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="space-y-0.5">
                      <Link
                        href={`/books/${entry.book_id}`}
                        className="text-sm font-medium hover:underline"
                      >
                        {entry.book?.title ?? `Book #${entry.book_id}`}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        Queue position #{entry.waitlist_position}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === entry.id}
                      onClick={() => void handleCancelWaitlist(entry.id)}
                    >
                      Leave
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {pastLoans.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Borrowing History ({pastLoans.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {pastLoans.map((entry) => (
                <Badge key={entry.id} variant="outline" className="gap-1.5 py-1">
                  <span>{entry.book?.title ?? `Book #${entry.book_id}`}</span>
                  <span className="text-muted-foreground">
                    · {entry.status}
                  </span>
                </Badge>
              ))}
            </CardContent>
          </Card>
        )}
      </section>

      <Separator />

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BookmarkCheck className="size-5" />
            <h2 className="text-xl font-semibold tracking-tight">
              Reading Log Shelves ({logs.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["all", "want_to_read", "currently_reading", "already_read"] as const).map(
              (option) => (
                <Button
                  key={option}
                  size="sm"
                  variant={shelfFilter === option ? "default" : "outline"}
                  onClick={() => setShelfFilter(option)}
                >
                  {option === "all" ? "All Shelves" : SHELF_LABELS[option]}
                </Button>
              )
            )}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No titles on this shelf yet. Open any book from the catalog to add it
              to your Reading Log.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredLogs.map((log) => (
              <ReadingLogRow
                key={`${log.id}-${log.updated_at ?? ""}`}
                log={log}
                onSave={handleSaveLog}
                onDelete={handleDeleteLog}
                busyId={busyId}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
