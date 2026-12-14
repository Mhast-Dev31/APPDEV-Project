<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\BorrowRequest;
use App\Services\WaitlistService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class BookController extends Controller
{
    public function __construct(
        private readonly WaitlistService $waitlistService
    ) {}

    /**
     * List catalog books with optional search, subject, and availability filters.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Book::query()
            ->withCount([
                'borrowRequests as waitlist_count' => fn ($builder) => $builder
                    ->where('status', BorrowRequest::STATUS_WAITLISTED),
            ]);

        if ($search = trim((string) $request->query('q', ''))) {
            $like = '%' . $search . '%';
            $query->where(function ($builder) use ($like) {
                $builder->where('title', 'like', $like)
                    ->orWhere('author', 'like', $like)
                    ->orWhere('subject', 'like', $like)
                    ->orWhere('isbn', 'like', $like)
                    ->orWhere('open_library_key', 'like', $like);
            });
        }

        $subject = trim((string) $request->query('subject', ''));
        if ($subject !== '' && strtolower($subject) !== 'all') {
            $query->where('subject', $subject);
        }

        $availability = strtolower(trim((string) $request->query('availability', '')));
        if ($availability === 'available') {
            $query->where('available_copies', '>', 0);
        } elseif ($availability === 'waitlist') {
            $query->where('available_copies', 0);
        }

        $books = $query->orderBy('title')->get();
        $subjects = Book::query()
            ->select('subject')
            ->distinct()
            ->orderBy('subject')
            ->pluck('subject');

        return response()->json([
            'books' => $books,
            'subjects' => $subjects,
        ]);
    }

    /**
     * Show unified work details, availability, and current user status when signed in.
     */
    public function show(Request $request, Book $book): JsonResponse
    {
        $waitlistCount = $book->borrowRequests()
            ->where('status', BorrowRequest::STATUS_WAITLISTED)
            ->count();

        $userBorrow = null;
        $userReadingLog = null;

        if ($user = $request->user('sanctum')) {
            $userBorrow = $book->borrowRequests()
                ->where('user_id', $user->id)
                ->whereIn('status', [
                    BorrowRequest::STATUS_BORROWED,
                    BorrowRequest::STATUS_WAITLISTED,
                ])
                ->latest('id')
                ->first();

            $userReadingLog = $book->readingLogs()
                ->where('user_id', $user->id)
                ->first();
        }

        return response()->json([
            'book' => $book,
            'waitlist_count' => $waitlistCount,
            'user_borrow' => $userBorrow,
            'user_reading_log' => $userReadingLog,
        ]);
    }

    /**
     * Store a new book in the local catalog.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'open_library_key' => 'nullable|string|max:64|unique:books,open_library_key',
            'isbn' => 'nullable|string|max:32',
            'title' => 'required|string|max:255',
            'author' => 'required|string|max:255',
            'subject' => 'required|string|max:120',
            'publication_year' => 'nullable|integer|min:1000|max:2100',
            'editions_count' => 'nullable|integer|min:1|max:5000',
            'cover_url' => 'nullable|url|max:500',
            'description' => 'nullable|string|max:3000',
            'total_copies' => 'required|integer|min:1|max:500',
        ]);

        $book = Book::create([
            'open_library_key' => $validated['open_library_key'] ?? null,
            'isbn' => $validated['isbn'] ?? null,
            'title' => $validated['title'],
            'author' => $validated['author'],
            'subject' => $validated['subject'],
            'publication_year' => $validated['publication_year'] ?? null,
            'editions_count' => $validated['editions_count'] ?? 1,
            'cover_url' => $validated['cover_url'] ?? null,
            'description' => $validated['description'] ?? null,
            'total_copies' => $validated['total_copies'],
            'available_copies' => $validated['total_copies'],
        ]);

        return response()->json([
            'message' => 'Book added to catalog',
            'book' => $book,
        ], 201);
    }

    /**
     * Update an existing book record, recalculate availability, and promote queued patrons if copies increased.
     */
    public function update(Request $request, Book $book): JsonResponse
    {
        $validated = $request->validate([
            'open_library_key' => 'nullable|string|max:64|unique:books,open_library_key,' . $book->id,
            'isbn' => 'nullable|string|max:32',
            'title' => 'sometimes|required|string|max:255',
            'author' => 'sometimes|required|string|max:255',
            'subject' => 'sometimes|required|string|max:120',
            'publication_year' => 'nullable|integer|min:1000|max:2100',
            'editions_count' => 'nullable|integer|min:1|max:5000',
            'cover_url' => 'nullable|url|max:500',
            'description' => 'nullable|string|max:3000',
            'total_copies' => 'sometimes|required|integer|min:1|max:500',
        ]);

        $promoted = DB::transaction(function () use ($book, $validated) {
            $lockedBook = Book::whereKey($book->id)->lockForUpdate()->firstOrFail();

            if (array_key_exists('total_copies', $validated)) {
                $activeBorrowedCount = $lockedBook->borrowRequests()
                    ->where('status', BorrowRequest::STATUS_BORROWED)
                    ->count();

                $validated['available_copies'] = max(0, $validated['total_copies'] - $activeBorrowedCount);
            }

            $lockedBook->update($validated);
            $lockedBook->refresh();

            return $this->waitlistService->fillAvailableCopiesFromWaitlist($lockedBook);
        });

        $promotedCount = count($promoted);

        return response()->json([
            'message' => $promotedCount > 0
                ? "Book updated and auto-promoted {$promotedCount} waitlisted patron(s)."
                : 'Book updated successfully',
            'book' => $book->fresh(),
            'promoted_count' => $promotedCount,
        ]);
    }

    /**
     * Remove a book from the catalog.
     */
    public function destroy(Book $book): JsonResponse
    {
        $book->delete();

        return response()->json([
            'message' => 'Book deleted successfully',
        ]);
    }

    /**
     * Search OpenLibrary.org public Works API to import clean metadata.
     */
    public function searchOpenLibrary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => 'required|string|min:2|max:150',
        ]);

        try {
            $response = Http::timeout(10)
                ->acceptJson()
                ->get('https://openlibrary.org/search.json', [
                    'q' => $validated['q'],
                    'limit' => 8,
                    'fields' => 'key,title,author_name,subject,first_publish_year,edition_count,cover_i,isbn',
                ]);
        } catch (\Throwable $exception) {
            return response()->json([
                'message' => 'Unable to reach OpenLibrary.org right now.',
            ], 502);
        }

        if (!$response->successful()) {
            return response()->json([
                'message' => 'OpenLibrary.org search returned an error.',
            ], 502);
        }

        $docs = $response->json('docs', []);

        $results = collect($docs)->map(function (array $doc) {
            $rawKey = (string) ($doc['key'] ?? '');
            $workKey = $rawKey !== '' ? Str::limit(ltrim(str_replace('/works/', '', $rawKey), '/'), 64, '') : null;
            $coverId = $doc['cover_i'] ?? null;
            $isbnList = $doc['isbn'] ?? [];
            $subjectList = $doc['subject'] ?? [];
            $year = isset($doc['first_publish_year']) ? (int) $doc['first_publish_year'] : null;

            return [
                'open_library_key' => $workKey ?: null,
                'isbn' => is_array($isbnList) && count($isbnList) > 0
                    ? Str::limit((string) $isbnList[0], 32, '')
                    : null,
                'title' => Str::limit((string) ($doc['title'] ?? 'Untitled Work'), 255, ''),
                'author' => is_array($doc['author_name'] ?? null) && count($doc['author_name']) > 0
                    ? Str::limit(implode(', ', array_slice($doc['author_name'], 0, 2)), 255, '')
                    : 'Unknown Author',
                'subject' => is_array($subjectList) && count($subjectList) > 0
                    ? Str::limit((string) $subjectList[0], 120, '')
                    : 'General',
                'publication_year' => ($year && $year >= 1000 && $year <= 2100) ? $year : null,
                'editions_count' => isset($doc['edition_count']) ? max(1, (int) $doc['edition_count']) : 1,
                'cover_url' => $coverId ? "https://covers.openlibrary.org/b/id/{$coverId}-L.jpg" : null,
            ];
        })->values();

        return response()->json([
            'results' => $results,
        ]);
    }
}
