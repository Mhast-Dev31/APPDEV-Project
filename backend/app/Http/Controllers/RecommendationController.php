<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\BorrowRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class RecommendationController extends Controller
{
    /**
     * Recommend books from the live catalog using Gemini with deterministic fallback.
     */
    public function recommend(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'query' => 'nullable|string|max:300',
        ]);

        $query = trim((string) ($validated['query'] ?? ''));
        $books = Book::query()->orderBy('title')->get();

        if ($books->isEmpty()) {
            return response()->json([
                'source' => 'catalog-matcher',
                'summary' => 'No books are available in the catalog yet.',
                'recommendations' => [],
            ]);
        }

        $user = $request->user('sanctum');
        $preferredSubjects = [];
        $activeBookIds = [];

        if ($user) {
            $preferredSubjects = $user->readingLogs()
                ->with('book:id,subject')
                ->get()
                ->pluck('book.subject')
                ->filter()
                ->unique()
                ->values()
                ->all();

            $activeBookIds = $user->borrowRequests()
                ->whereIn('status', [
                    BorrowRequest::STATUS_BORROWED,
                    BorrowRequest::STATUS_WAITLISTED,
                ])
                ->pluck('book_id')
                ->all();
        }

        $geminiResult = $this->tryGeminiRecommendations(
            $books,
            $query,
            $preferredSubjects,
            $activeBookIds
        );

        if ($geminiResult !== null) {
            return response()->json($geminiResult);
        }

        return response()->json(
            $this->buildFallbackRecommendations(
                $books,
                $query,
                $preferredSubjects,
                $activeBookIds
            )
        );
    }

    /**
     * Provide concise reader takeaways for a single catalog book.
     */
    public function summarizeBook(Book $book): JsonResponse
    {
        ['api_key' => $apiKey, 'model' => $model] = $this->getGeminiConfig();

        if ($apiKey !== '') {
            $prompt = sprintf(
                "Summarize the book '%s' by %s (Subject: %s, First published: %s) for library patrons.\nDescription: %s\nReturn strict JSON: {\"overview\": \"2 sentence overview\", \"highlights\": [\"point 1\", \"point 2\", \"point 3\"]}.",
                $book->title,
                $book->author,
                $book->subject,
                $book->publication_year ?? 'Unknown',
                $book->description ?? 'General library title'
            );

            $parsed = $this->callGeminiJson($apiKey, $model, $prompt);
            if (is_array($parsed) && !empty($parsed['overview'])) {
                $highlights = is_array($parsed['highlights'] ?? null)
                    ? array_values(array_slice(array_map('strval', $parsed['highlights']), 0, 3))
                    : [];

                return response()->json([
                    'source' => 'gemini',
                    'overview' => (string) $parsed['overview'],
                    'highlights' => $highlights,
                ]);
            }
        }

        $availabilityNote = $book->available_copies > 0
            ? "{$book->available_copies} of {$book->total_copies} copies are currently available for a 14-day loan."
            : 'All copies are currently checked out; joining the waitlist will auto-promote you when returned.';

        return response()->json([
            'source' => 'catalog-summary',
            'overview' => $book->description
                ?: "{$book->title} by {$book->author} is cataloged under {$book->subject}.",
            'highlights' => [
                "Author & Subject: {$book->author} ({$book->subject}).",
                "Unified Editions: {$book->editions_count} grouped edition(s) under one clean record.",
                "Lending Status: {$availabilityNote}",
            ],
        ]);
    }

    /**
     * @param  Collection<int, Book>  $books
     * @param  list<string>  $preferredSubjects
     * @param  list<int>  $activeBookIds
     * @return array<string, mixed>|null
     */
    private function tryGeminiRecommendations(
        Collection $books,
        string $query,
        array $preferredSubjects,
        array $activeBookIds
    ): ?array {
        ['api_key' => $apiKey, 'model' => $model] = $this->getGeminiConfig();
        if ($apiKey === '') {
            return null;
        }
        $catalogSnapshot = $books->map(fn (Book $book) => [
            'id' => $book->id,
            'title' => $book->title,
            'author' => $book->author,
            'subject' => $book->subject,
            'year' => $book->publication_year,
            'available_copies' => $book->available_copies,
            'description' => Str::limit((string) $book->description, 180),
        ])->values()->all();

        $prompt = implode("\n", [
            'You are a helpful library catalog assistant.',
            'Recommend up to 3 books strictly using book IDs from the provided catalog JSON.',
            'Patron query: ' . ($query !== '' ? $query : 'Recommend top books to read next.'),
            'Patron preferred subjects from reading log: ' . (count($preferredSubjects) > 0 ? implode(', ', $preferredSubjects) : 'None yet'),
            'Book IDs already borrowed or waitlisted by patron (avoid if better alternatives exist): ' . (count($activeBookIds) > 0 ? implode(', ', $activeBookIds) : 'None'),
            'Catalog JSON: ' . json_encode($catalogSnapshot),
            'Respond in strict JSON format: {"summary": "1 concise sentence", "recommendations": [{"book_id": 1, "reason": "1 concise sentence why it fits"}]}',
        ]);

        $parsed = $this->callGeminiJson($apiKey, $model, $prompt);
        if (!is_array($parsed) || !is_array($parsed['recommendations'] ?? null)) {
            return null;
        }

        $booksById = $books->keyBy('id');
        $items = [];

        foreach ($parsed['recommendations'] as $entry) {
            if (!is_array($entry) || !isset($entry['book_id'])) {
                continue;
            }
            $book = $booksById->get((int) $entry['book_id']);
            if (!$book) {
                continue;
            }
            $items[] = [
                'book' => $book,
                'reason' => (string) ($entry['reason'] ?? "Matches your interest in {$book->subject}."),
            ];
            if (count($items) >= 3) {
                break;
            }
        }

        if (count($items) === 0) {
            return null;
        }

        return [
            'source' => 'gemini',
            'summary' => (string) ($parsed['summary'] ?? 'Personalized recommendations based on your catalog and reading interests.'),
            'recommendations' => $items,
        ];
    }

    /**
     * @return array{api_key: string, model: string}
     */
    private function getGeminiConfig(): array
    {
        $apiKey = trim((string) config('services.gemini.api_key', ''), " \t\n\r\0\x0B\"'");
        $model = trim((string) config('services.gemini.model', 'gemini-2.5-flash'), " \t\n\r\0\x0B\"'");

        return [
            'api_key' => $apiKey,
            'model' => $model !== '' ? $model : 'gemini-2.5-flash',
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function callGeminiJson(string $apiKey, string $model, string $prompt): ?array
    {
        try {
            $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";
            $generationConfig = [
                'responseMimeType' => 'application/json',
                'temperature' => 0.3,
            ];

            if (str_starts_with($model, 'gemini-2.5-flash')) {
                $generationConfig['thinkingConfig'] = ['thinkingBudget' => 0];
            }

            $response = Http::timeout(20)
                ->acceptJson()
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->post($endpoint, [
                    'contents' => [
                        [
                            'parts' => [
                                ['text' => $prompt],
                            ],
                        ],
                    ],
                    'generationConfig' => $generationConfig,
                ]);

            if (!$response->successful()) {
                Log::warning('Gemini API request failed', [
                    'model' => $model,
                    'status' => $response->status(),
                    'error' => $response->json('error.message') ?? $response->body(),
                ]);

                return null;
            }

            $parts = $response->json('candidates.0.content.parts', []);
            if (!is_array($parts)) {
                return null;
            }

            $text = collect($parts)
                ->filter(fn ($part) => is_array($part) && empty($part['thought']) && isset($part['text']))
                ->pluck('text')
                ->implode("\n");

            $text = trim($text);
            if ($text === '') {
                return null;
            }

            // Strip optional markdown code fences if the model wraps JSON output
            if (preg_match('/^```(?:json)?\s*(.*?)\s*```$/s', $text, $matches) === 1) {
                $text = $matches[1];
            }

            $decoded = json_decode($text, true);
            if (!is_array($decoded)) {
                Log::warning('Gemini API returned non-JSON payload', [
                    'model' => $model,
                    'preview' => Str::limit($text, 200),
                ]);

                return null;
            }

            return $decoded;
        } catch (\Throwable $exception) {
            Log::warning('Gemini API request threw an exception', [
                'model' => $model,
                'message' => $exception->getMessage(),
            ]);

            return null;
        }
    }

    /**
     * @param  Collection<int, Book>  $books
     * @param  list<string>  $preferredSubjects
     * @param  list<int>  $activeBookIds
     * @return array<string, mixed>
     */
    private function buildFallbackRecommendations(
        Collection $books,
        string $query,
        array $preferredSubjects,
        array $activeBookIds
    ): array {
        $normalizedQuery = strtolower($query);
        $wantsAvailable = str_contains($normalizedQuery, 'available') || str_contains($normalizedQuery, 'now');
        $tokens = collect(preg_split('/\s+/', preg_replace('/[^a-z0-9\s]/', ' ', $normalizedQuery)) ?: [])
            ->filter(fn ($word) => strlen($word) >= 3 && !in_array($word, ['book', 'books', 'read', 'recommend', 'available', 'now', 'want', 'find'], true))
            ->values();

        $scored = $books->map(function (Book $book) use ($tokens, $wantsAvailable, $preferredSubjects, $activeBookIds) {
            $haystack = strtolower(implode(' ', [
                $book->title,
                $book->author,
                $book->subject,
                (string) $book->description,
            ]));

            $score = 0;
            $matchedTerms = [];

            foreach ($tokens as $token) {
                if (str_contains($haystack, $token)) {
                    $score += 10;
                    $matchedTerms[] = $token;
                }
            }

            if ($wantsAvailable && $book->available_copies > 0) {
                $score += 8;
            } elseif ($book->available_copies > 0) {
                $score += 2;
            }

            $matchesShelf = in_array($book->subject, $preferredSubjects, true);
            if ($matchesShelf) {
                $score += 5;
            }

            if (!in_array($book->id, $activeBookIds, true)) {
                $score += 1;
            }

            $reasonParts = [];
            if (count($matchedTerms) > 0) {
                $reasonParts[] = 'Matches "' . implode(', ', array_unique($matchedTerms)) . '"';
            }
            if ($matchesShelf) {
                $reasonParts[] = "Aligns with your {$book->subject} reading log";
            }
            if ($book->available_copies > 0) {
                $copyWord = $book->available_copies === 1 ? 'copy' : 'copies';
                $reasonParts[] = "{$book->available_copies} {$copyWord} ready to borrow";
            } else {
                $reasonParts[] = 'Available via smart waitlist auto-promotion';
            }

            return [
                'score' => $score,
                'book' => $book,
                'reason' => implode('. ', $reasonParts) . '.',
            ];
        })->sortByDesc('score')->take(3)->values();

        $summary = $query !== ''
            ? "Top catalog matches for \"{$query}\"."
            : 'Recommended picks based on catalog availability and your reading profile.';

        return [
            'source' => 'catalog-matcher',
            'summary' => $summary,
            'recommendations' => $scored->map(fn ($item) => [
                'book' => $item['book'],
                'reason' => $item['reason'],
            ])->all(),
        ];
    }
}
