<?php

namespace Database\Seeders;

use App\Models\Book;
use App\Models\BorrowRequest;
use App\Models\User;
use Illuminate\Database\Seeder;

class BookSeeder extends Seeder
{
    /**
     * Seed starter Open Library works with grouped edition metadata.
     */
    public function run(): void
    {
        $catalog = [
            [
                'open_library_key' => 'OL27448W',
                'isbn' => '9780547928227',
                'title' => 'The Hobbit',
                'author' => 'J. R. R. Tolkien',
                'subject' => 'Fantasy',
                'publication_year' => 1937,
                'editions_count' => 14,
                'cover_url' => 'https://covers.openlibrary.org/b/isbn/9780547928227-L.jpg',
                'description' => 'Bilbo Baggins is swept into a quest to reclaim the lost Dwarf Kingdom of Erebor from the fearsome dragon Smaug.',
                'total_copies' => 3,
                'available_copies' => 3,
            ],
            [
                'open_library_key' => 'OL82563W',
                'isbn' => '9780134494166',
                'title' => 'Clean Architecture',
                'author' => 'Robert C. Martin',
                'subject' => 'Software Engineering',
                'publication_year' => 2017,
                'editions_count' => 4,
                'cover_url' => 'https://covers.openlibrary.org/b/isbn/9780134494166-L.jpg',
                'description' => 'A practical guide to software structure, modular boundaries, and maintainable application design.',
                'total_copies' => 2,
                'available_copies' => 2,
            ],
            [
                'open_library_key' => 'OL45804W',
                'isbn' => '9781449373320',
                'title' => 'Designing Data-Intensive Applications',
                'author' => 'Martin Kleppmann',
                'subject' => 'Computer Science',
                'publication_year' => 2017,
                'editions_count' => 3,
                'cover_url' => 'https://covers.openlibrary.org/b/isbn/9781449373320-L.jpg',
                'description' => 'Foundational principles behind scalable, reliable, and maintainable distributed data systems.',
                'total_copies' => 1,
                'available_copies' => 0,
            ],
            [
                'open_library_key' => 'OL14933414W',
                'isbn' => '9780201633610',
                'title' => 'Design Patterns',
                'author' => 'Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides',
                'subject' => 'Software Engineering',
                'publication_year' => 1994,
                'editions_count' => 7,
                'cover_url' => 'https://covers.openlibrary.org/b/isbn/9780201633610-L.jpg',
                'description' => 'Reusable object-oriented software solutions cataloged across creational, structural, and behavioral patterns.',
                'total_copies' => 2,
                'available_copies' => 2,
            ],
            [
                'open_library_key' => 'OL1168083W',
                'isbn' => '9780451524935',
                'title' => '1984',
                'author' => 'George Orwell',
                'subject' => 'Literature',
                'publication_year' => 1949,
                'editions_count' => 21,
                'cover_url' => 'https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg',
                'description' => 'A dystopian classic exploring surveillance, censorship, and truth in an authoritarian state.',
                'total_copies' => 4,
                'available_copies' => 4,
            ],
            [
                'open_library_key' => 'OL17352669W',
                'isbn' => '9780062316097',
                'title' => 'Sapiens: A Brief History of Humankind',
                'author' => 'Yuval Noah Harari',
                'subject' => 'History',
                'publication_year' => 2011,
                'editions_count' => 9,
                'cover_url' => 'https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg',
                'description' => 'An accessible survey of human evolution, culture, science, and shared institutions.',
                'total_copies' => 2,
                'available_copies' => 2,
            ],
        ];

        foreach ($catalog as $entry) {
            Book::firstOrCreate(
                ['open_library_key' => $entry['open_library_key']],
                $entry
            );
        }

        // Seed one active loan for the waitlist-ready title if no borrows exist yet
        $waitlistTitle = Book::where('open_library_key', 'OL45804W')->first();
        $patron = User::where('email', 'juan@example.com')->first();

        if ($waitlistTitle && $patron && BorrowRequest::count() === 0) {
            BorrowRequest::create([
                'user_id' => $patron->id,
                'book_id' => $waitlistTitle->id,
                'status' => BorrowRequest::STATUS_BORROWED,
                'waitlist_position' => null,
                'borrowed_at' => now()->subDays(2),
                'due_at' => now()->addDays(12),
            ]);
        }
    }
}
