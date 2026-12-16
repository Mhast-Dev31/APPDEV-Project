<?php

namespace Tests\Feature;

use App\Models\Book;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RecommendationGeminiTest extends TestCase
{
    use RefreshDatabase;

    public function test_recommendations_parse_gemini_response_with_thinking_parts_and_fences(): void
    {
        config([
            'services.gemini.api_key' => ' "test-gemini-key" ',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        $book = Book::create([
            'title' => 'Clean Architecture',
            'author' => 'Robert C. Martin',
            'subject' => 'Software Engineering',
            'total_copies' => 2,
            'available_copies' => 2,
            'description' => 'Modular design principles.',
        ]);

        $payloadJson = json_encode([
            'summary' => 'Great software architecture pick available now.',
            'recommendations' => [
                [
                    'book_id' => $book->id,
                    'reason' => 'Covers clean boundaries and architecture directly.',
                ],
            ],
        ]);

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => 'Internal reasoning step...', 'thought' => true],
                                ['text' => "```json\n{$payloadJson}\n```"],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $response = $this->postJson('/api/recommendations', [
            'query' => 'Available software architecture books',
        ]);

        $response->assertOk()
            ->assertJsonPath('source', 'gemini')
            ->assertJsonPath('summary', 'Great software architecture pick available now.')
            ->assertJsonPath('recommendations.0.book.id', $book->id)
            ->assertJsonPath('recommendations.0.reason', 'Covers clean boundaries and architecture directly.');

        Http::assertSent(function (Request $request) {
            return $request->hasHeader('x-goog-api-key', 'test-gemini-key')
                && ($request['generationConfig']['thinkingConfig']['thinkingBudget'] ?? null) === 0
                && str_contains($request->url(), 'gemini-2.5-flash:generateContent');
        });
    }

    public function test_book_summary_uses_gemini_when_configured(): void
    {
        config([
            'services.gemini.api_key' => 'test-gemini-key',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        $book = Book::create([
            'title' => 'Designing Data-Intensive Applications',
            'author' => 'Martin Kleppmann',
            'subject' => 'Computer Science',
            'total_copies' => 1,
            'available_copies' => 1,
        ]);

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'overview' => 'Explains replication, partitioning, and stream processing.',
                                        'highlights' => ['Consistency trade-offs', 'Batch & stream systems', 'Practical patterns'],
                                    ]),
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $this->postJson("/api/books/{$book->id}/summary")
            ->assertOk()
            ->assertJsonPath('source', 'gemini')
            ->assertJsonPath('overview', 'Explains replication, partitioning, and stream processing.')
            ->assertJsonCount(3, 'highlights');
    }

    public function test_recommendations_fall_back_gracefully_with_plural_copy_grammar_on_api_error(): void
    {
        config([
            'services.gemini.api_key' => 'test-gemini-key',
            'services.gemini.model' => 'gemini-2.5-flash',
        ]);

        Book::create([
            'title' => 'Design Patterns',
            'author' => 'Erich Gamma',
            'subject' => 'Software Engineering',
            'total_copies' => 2,
            'available_copies' => 2,
        ]);

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response(['error' => ['message' => 'API key invalid']], 400),
        ]);

        $this->postJson('/api/recommendations', ['query' => 'design'])
            ->assertOk()
            ->assertJsonPath('source', 'catalog-matcher')
            ->assertJsonPath('recommendations.0.reason', 'Matches "design". 2 copies ready to borrow.');
    }
}
