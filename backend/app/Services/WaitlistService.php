<?php

namespace App\Services;

use App\Models\Book;
use App\Models\BorrowRequest;
use App\Models\UserNotification;

class WaitlistService
{
    /**
     * Promote the earliest waitlisted patron for a locked book and send an alert.
     */
    public function promoteNextWaitlisted(Book $lockedBook): ?BorrowRequest
    {
        $nextInLine = BorrowRequest::where('book_id', $lockedBook->id)
            ->where('status', BorrowRequest::STATUS_WAITLISTED)
            ->orderBy('waitlist_position')
            ->orderBy('id')
            ->lockForUpdate()
            ->first();

        if (!$nextInLine) {
            return null;
        }

        $dueAt = now()->addDays(14);
        $nextInLine->update([
            'status' => BorrowRequest::STATUS_BORROWED,
            'waitlist_position' => null,
            'borrowed_at' => now(),
            'due_at' => $dueAt,
        ]);

        $this->reindexWaitlist($lockedBook->id);

        $this->createAlert(
            $nextInLine->user_id,
            $lockedBook->id,
            UserNotification::TYPE_WAITLIST_PROMOTED,
            "Waitlist Promoted: \"{$lockedBook->title}\"",
            'A copy became available and was automatically checked out to you until ' . $dueAt->format('M j, Y') . '.'
        );

        return $nextInLine->fresh(['user:id,name,email', 'book']);
    }

    /**
     * Promote multiple queued patrons when total copies of a book increase.
     *
     * @return list<BorrowRequest>
     */
    public function fillAvailableCopiesFromWaitlist(Book $lockedBook): array
    {
        $promoted = [];

        while ($lockedBook->available_copies > 0) {
            $next = $this->promoteNextWaitlisted($lockedBook);
            if (!$next) {
                break;
            }
            $lockedBook->decrement('available_copies');
            $promoted[] = $next;
        }

        return $promoted;
    }

    /**
     * Keep waitlist positions sequential after promotions or cancellations.
     */
    public function reindexWaitlist(int $bookId): void
    {
        $remaining = BorrowRequest::where('book_id', $bookId)
            ->where('status', BorrowRequest::STATUS_WAITLISTED)
            ->orderBy('waitlist_position')
            ->orderBy('id')
            ->get();

        foreach ($remaining as $index => $entry) {
            $position = $index + 1;
            if ($entry->waitlist_position !== $position) {
                $entry->update(['waitlist_position' => $position]);
            }
        }
    }

    public function createAlert(
        int $userId,
        ?int $bookId,
        string $type,
        string $title,
        string $message
    ): UserNotification {
        return UserNotification::create([
            'user_id' => $userId,
            'book_id' => $bookId,
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'is_read' => false,
        ]);
    }

    /**
     * Send automated reminders for loans due within 48 hours or already overdue.
     */
    public function sendDueDateReminders(): int
    {
        $cutoff = now()->addHours(48);
        $recentThreshold = now()->subHours(24);

        $loans = BorrowRequest::query()
            ->with('book:id,title')
            ->where('status', BorrowRequest::STATUS_BORROWED)
            ->whereNotNull('due_at')
            ->where('due_at', '<=', $cutoff)
            ->get();

        $sentCount = 0;

        foreach ($loans as $loan) {
            $alreadyNotifiedRecently = UserNotification::query()
                ->where('user_id', $loan->user_id)
                ->where('book_id', $loan->book_id)
                ->where('type', UserNotification::TYPE_DUE_REMINDER)
                ->where('created_at', '>=', $recentThreshold)
                ->exists();

            if ($alreadyNotifiedRecently) {
                continue;
            }

            $bookTitle = $loan->book?->title ?? "Book #{$loan->book_id}";
            $isOverdue = $loan->due_at->isPast();
            $dueLabel = $loan->due_at->format('M j, Y');

            $this->createAlert(
                $loan->user_id,
                $loan->book_id,
                UserNotification::TYPE_DUE_REMINDER,
                $isOverdue
                    ? "Overdue Loan: \"{$bookTitle}\""
                    : "Due Soon: \"{$bookTitle}\"",
                $isOverdue
                    ? "This copy was due on {$dueLabel}. Please return it so waitlisted patrons can borrow it."
                    : "Reminder: this copy is due on {$dueLabel}. Return on time to avoid overdue holds."
            );

            $sentCount++;
        }

        return $sentCount;
    }
}
