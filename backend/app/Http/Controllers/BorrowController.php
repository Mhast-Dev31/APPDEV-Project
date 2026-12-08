<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\BorrowRequest;
use App\Models\UserNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BorrowController extends Controller
{
    /**
     * List the authenticated patron's borrow requests and waitlists.
     */
    public function myBorrows(Request $request): JsonResponse
    {
        $requests = BorrowRequest::query()
            ->with('book')
            ->where('user_id', $request->user()->id)
            ->orderByRaw("CASE status WHEN 'borrowed' THEN 1 WHEN 'waitlisted' THEN 2 WHEN 'returned' THEN 3 ELSE 4 END")
            ->latest('updated_at')
            ->get();

        return response()->json([
            'borrow_requests' => $requests,
        ]);
    }

    /**
     * List all borrow and waitlist records across patrons for management view.
     */
    public function allLoans(): JsonResponse
    {
        $requests = BorrowRequest::query()
            ->with(['book', 'user:id,name,email'])
            ->orderByRaw("CASE status WHEN 'borrowed' THEN 1 WHEN 'waitlisted' THEN 2 WHEN 'returned' THEN 3 ELSE 4 END")
            ->orderBy('waitlist_position')
            ->latest('updated_at')
            ->get();

        return response()->json([
            'borrow_requests' => $requests,
        ]);
    }

    /**
     * Borrow an available copy or automatically join the waitlist queue.
     */
    public function borrow(Request $request, Book $book): JsonResponse
    {
        $user = $request->user();

        $result = DB::transaction(function () use ($user, $book) {
            $lockedBook = Book::whereKey($book->id)->lockForUpdate()->firstOrFail();

            $existing = BorrowRequest::where('user_id', $user->id)
                ->where('book_id', $lockedBook->id)
                ->whereIn('status', [
                    BorrowRequest::STATUS_BORROWED,
                    BorrowRequest::STATUS_WAITLISTED,
                ])
                ->lockForUpdate()
                ->first();

            if ($existing) {
                return [
                    'conflict' => true,
                    'status_code' => 409,
                    'message' => $existing->status === BorrowRequest::STATUS_BORROWED
                        ? 'You already have this book checked out.'
                        : 'You are already in the waitlist for this book (#' . $existing->waitlist_position . ').',
                    'borrow_request' => $existing->load('book'),
                ];
            }

            if ($lockedBook->available_copies > 0) {
                $lockedBook->decrement('available_copies');

                $dueAt = now()->addDays(14);
                $borrowRequest = BorrowRequest::create([
                    'user_id' => $user->id,
                    'book_id' => $lockedBook->id,
                    'status' => BorrowRequest::STATUS_BORROWED,
                    'waitlist_position' => null,
                    'borrowed_at' => now(),
                    'due_at' => $dueAt,
                ]);

                $this->createAlert(
                    $user->id,
                    $lockedBook->id,
                    UserNotification::TYPE_BORROW_CONFIRMED,
                    "Borrowed \"{$lockedBook->title}\"",
                    'Checked out for 14 days (due ' . $dueAt->format('M j, Y') . ').'
                );

                return [
                    'conflict' => false,
                    'status_code' => 201,
                    'message' => 'Book borrowed successfully for 14 days.',
                    'borrow_request' => $borrowRequest->load('book'),
                ];
            }

            $nextPosition = (int) BorrowRequest::where('book_id', $lockedBook->id)
                ->where('status', BorrowRequest::STATUS_WAITLISTED)
                ->max('waitlist_position') + 1;

            $waitlistRequest = BorrowRequest::create([
                'user_id' => $user->id,
                'book_id' => $lockedBook->id,
                'status' => BorrowRequest::STATUS_WAITLISTED,
                'waitlist_position' => $nextPosition,
            ]);

            $this->createAlert(
                $user->id,
                $lockedBook->id,
                UserNotification::TYPE_WAITLIST_JOINED,
                "Waitlist joined: \"{$lockedBook->title}\"",
                "You are #{$nextPosition} in the queue and will be auto-promoted as soon as a copy is returned."
            );

            return [
                'conflict' => false,
                'status_code' => 201,
                'message' => "All copies are currently checked out. Added to waitlist (#{$nextPosition}).",
                'borrow_request' => $waitlistRequest->load('book'),
            ];
        });

        return response()->json([
            'message' => $result['message'],
            'borrow_request' => $result['borrow_request'],
        ], $result['status_code']);
    }

    /**
     * Return a borrowed copy and automatically promote the next waitlisted patron.
     */
    public function returnBook(BorrowRequest $borrowRequest): JsonResponse
    {
        $result = DB::transaction(function () use ($borrowRequest) {
            $lockedRequest = BorrowRequest::whereKey($borrowRequest->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedRequest->status !== BorrowRequest::STATUS_BORROWED) {
                return [
                    'error' => true,
                    'status_code' => 422,
                    'message' => 'Only active borrowed records can be returned.',
                ];
            }

            $lockedBook = Book::whereKey($lockedRequest->book_id)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedRequest->update([
                'status' => BorrowRequest::STATUS_RETURNED,
                'returned_at' => now(),
            ]);

            $this->createAlert(
                $lockedRequest->user_id,
                $lockedBook->id,
                UserNotification::TYPE_BOOK_RETURNED,
                "Returned \"{$lockedBook->title}\"",
                'Thank you for returning this copy on time.'
            );

            // Auto-promote the earliest queued waitlist request when available
            $nextInLine = BorrowRequest::where('book_id', $lockedBook->id)
                ->where('status', BorrowRequest::STATUS_WAITLISTED)
                ->orderBy('waitlist_position')
                ->orderBy('id')
                ->lockForUpdate()
                ->first();

            $promoted = null;

            if ($nextInLine) {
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
                    'A copy was returned and automatically checked out to you until ' . $dueAt->format('M j, Y') . '.'
                );

                $promoted = $nextInLine->fresh(['user:id,name,email', 'book']);
            } else {
                $lockedBook->available_copies = min(
                    $lockedBook->total_copies,
                    $lockedBook->available_copies + 1
                );
                $lockedBook->save();
            }

            return [
                'error' => false,
                'status_code' => 200,
                'message' => $promoted
                    ? 'Book returned and next waitlisted patron was automatically promoted.'
                    : 'Book returned and copy is now available in the catalog.',
                'borrow_request' => $lockedRequest->fresh(['book', 'user:id,name,email']),
                'promoted_request' => $promoted,
            ];
        });

        if ($result['error']) {
            return response()->json([
                'message' => $result['message'],
            ], $result['status_code']);
        }

        return response()->json([
            'message' => $result['message'],
            'borrow_request' => $result['borrow_request'],
            'promoted_request' => $result['promoted_request'],
        ], $result['status_code']);
    }

    /**
     * Allow a patron to leave a waitlist queue and re-number remaining positions.
     */
    public function cancelWaitlist(Request $request, BorrowRequest $borrowRequest): JsonResponse
    {
        if ($borrowRequest->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'You can only cancel your own waitlist entries.',
            ], 403);
        }

        if ($borrowRequest->status !== BorrowRequest::STATUS_WAITLISTED) {
            return response()->json([
                'message' => 'Only waitlisted requests can be cancelled.',
            ], 422);
        }

        DB::transaction(function () use ($borrowRequest) {
            $locked = BorrowRequest::whereKey($borrowRequest->id)
                ->lockForUpdate()
                ->firstOrFail();

            $locked->update([
                'status' => BorrowRequest::STATUS_CANCELLED,
                'waitlist_position' => null,
            ]);

            $this->reindexWaitlist($locked->book_id);
        });

        return response()->json([
            'message' => 'Removed from waitlist.',
        ]);
    }

    private function reindexWaitlist(int $bookId): void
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

    private function createAlert(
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
}
