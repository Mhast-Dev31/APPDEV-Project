<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\BorrowRequest;
use App\Models\ContactMessage;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RoleAccessControlTest extends TestCase
{
    use RefreshDatabase;

    public function test_newly_registered_user_is_always_assigned_patron_role(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Luigi Miguel Gaspi',
            'email' => 'luigi@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => User::ROLE_ADMIN,
        ]);

        $response->assertCreated()
            ->assertJsonPath('user.email', 'luigi@example.com')
            ->assertJsonPath('user.role', User::ROLE_PATRON);

        $this->assertDatabaseHas('users', [
            'email' => 'luigi@example.com',
            'role' => User::ROLE_PATRON,
        ]);
    }

    public function test_patron_cannot_access_catalog_loan_or_inquiry_management_endpoints(): void
    {
        $patron = User::factory()->create();
        $book = Book::create([
            'title' => 'Clean Code',
            'author' => 'Robert C. Martin',
            'subject' => 'Software Engineering',
            'total_copies' => 2,
            'available_copies' => 2,
        ]);
        $inquiry = ContactMessage::create([
            'name' => 'Reader',
            'email' => 'reader@example.com',
            'subject' => 'Question',
            'message' => 'Please add more copies.',
            'status' => ContactMessage::STATUS_OPEN,
        ]);

        Sanctum::actingAs($patron);

        $this->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('user.role', User::ROLE_PATRON);

        $this->getJson('/api/openlibrary/search?q=clean+code')->assertForbidden();
        $this->postJson('/api/books', [
            'title' => 'Unauthorized Book',
            'author' => 'Tester',
            'subject' => 'CS',
            'total_copies' => 1,
        ])->assertForbidden();
        $this->putJson("/api/books/{$book->id}", ['total_copies' => 5])->assertForbidden();
        $this->deleteJson("/api/books/{$book->id}")->assertForbidden();
        $this->getJson('/api/manage/loans')->assertForbidden();
        $this->postJson('/api/manage/run-due-reminders')->assertForbidden();
        $this->getJson('/api/contact-messages')->assertForbidden();
        $this->patchJson("/api/contact-messages/{$inquiry->id}", ['status' => 'resolved'])->assertForbidden();

        $this->assertDatabaseHas('books', ['id' => $book->id, 'total_copies' => 2]);
        $this->assertDatabaseMissing('books', ['title' => 'Unauthorized Book']);
    }

    public function test_single_admin_can_manage_catalog_loans_and_inquiries(): void
    {
        $admin = User::factory()->admin()->create();
        $inquiry = ContactMessage::create([
            'name' => 'Reader',
            'email' => 'reader@example.com',
            'subject' => 'Add edition',
            'message' => 'Could we get DDIA?',
            'status' => ContactMessage::STATUS_OPEN,
        ]);

        Sanctum::actingAs($admin);

        $created = $this->postJson('/api/books', [
            'title' => 'Designing Data-Intensive Applications',
            'author' => 'Martin Kleppmann',
            'subject' => 'Distributed Systems',
            'total_copies' => 3,
        ])->assertCreated();

        $bookId = $created->json('book.id');

        $this->putJson("/api/books/{$bookId}", ['total_copies' => 4])
            ->assertOk()
            ->assertJsonPath('book.total_copies', 4);

        $this->getJson('/api/manage/loans')->assertOk();
        $this->postJson('/api/manage/run-due-reminders')->assertOk();
        $this->getJson('/api/contact-messages')->assertOk();
        $this->patchJson("/api/contact-messages/{$inquiry->id}", ['status' => 'resolved'])
            ->assertOk()
            ->assertJsonPath('inquiry.status', 'resolved');

        $this->deleteJson("/api/books/{$bookId}")->assertOk();
    }

    public function test_patron_can_return_own_loan_but_not_another_patrons_loan(): void
    {
        $borrower = User::factory()->create();
        $otherPatron = User::factory()->create();
        $admin = User::factory()->admin()->create();

        $book = Book::create([
            'title' => 'Refactoring',
            'author' => 'Martin Fowler',
            'subject' => 'Software Engineering',
            'total_copies' => 2,
            'available_copies' => 0,
        ]);

        $borrowerLoan = BorrowRequest::create([
            'user_id' => $borrower->id,
            'book_id' => $book->id,
            'status' => BorrowRequest::STATUS_BORROWED,
            'borrowed_at' => now(),
            'due_at' => now()->addDays(14),
        ]);

        $secondBorrowerLoan = BorrowRequest::create([
            'user_id' => $borrower->id,
            'book_id' => $book->id,
            'status' => BorrowRequest::STATUS_BORROWED,
            'borrowed_at' => now(),
            'due_at' => now()->addDays(14),
        ]);

        Sanctum::actingAs($otherPatron);
        $this->patchJson("/api/borrow-requests/{$borrowerLoan->id}/return")->assertForbidden();

        Sanctum::actingAs($borrower);
        $this->patchJson("/api/borrow-requests/{$borrowerLoan->id}/return")
            ->assertOk()
            ->assertJsonPath('borrow_request.status', BorrowRequest::STATUS_RETURNED);

        Sanctum::actingAs($admin);
        $this->patchJson("/api/borrow-requests/{$secondBorrowerLoan->id}/return")
            ->assertOk()
            ->assertJsonPath('borrow_request.status', BorrowRequest::STATUS_RETURNED);
    }

    public function test_seeder_assigns_admin_role_only_to_single_administrator_account(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(1, User::where('role', User::ROLE_ADMIN)->count());
        $this->assertDatabaseHas('users', [
            'email' => 'admin@example.com',
            'role' => User::ROLE_ADMIN,
        ]);
        $this->assertDatabaseHas('users', [
            'email' => 'juan@example.com',
            'role' => User::ROLE_PATRON,
        ]);
    }
}
