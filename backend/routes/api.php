<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\BookController;
use App\Http\Controllers\BorrowController;
use App\Http\Controllers\ContactMessageController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ReadingLogController;
use App\Http\Controllers\RecommendationController;
use Illuminate\Support\Facades\Route;

// Public routes
Route::post('/register', [AuthController::class, 'register'])
    ->middleware('throttle:10,1');

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:10,1');

Route::get('/books', [BookController::class, 'index']);
Route::get('/books/{book}', [BookController::class, 'show']);
Route::post('/books/{book}/summary', [RecommendationController::class, 'summarizeBook'])
    ->middleware('throttle:20,1');
Route::post('/recommendations', [RecommendationController::class, 'recommend'])
    ->middleware('throttle:20,1');
Route::post('/contact', [ContactMessageController::class, 'store']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'profile']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Borrowing, waitlist queue, and smart auto-promotion
    Route::post('/books/{book}/borrow', [BorrowController::class, 'borrow']);
    Route::get('/my-borrows', [BorrowController::class, 'myBorrows']);
    Route::patch('/borrow-requests/{borrowRequest}/return', [BorrowController::class, 'returnBook']);
    Route::delete('/borrow-requests/{borrowRequest}', [BorrowController::class, 'cancelWaitlist']);

    // Smart alerts
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'markAllRead']);

    // Personal reading logs
    Route::get('/reading-logs', [ReadingLogController::class, 'index']);
    Route::post('/reading-logs', [ReadingLogController::class, 'store']);
    Route::patch('/reading-logs/{readingLog}', [ReadingLogController::class, 'update']);
    Route::delete('/reading-logs/{readingLog}', [ReadingLogController::class, 'destroy']);

    // Single-administrator catalog management, loans desk, and inquiry review
    Route::middleware('admin')->group(function () {
        Route::get('/openlibrary/search', [BookController::class, 'searchOpenLibrary']);
        Route::post('/books', [BookController::class, 'store']);
        Route::put('/books/{book}', [BookController::class, 'update']);
        Route::delete('/books/{book}', [BookController::class, 'destroy']);

        Route::get('/manage/loans', [BorrowController::class, 'allLoans']);
        Route::post('/manage/run-due-reminders', [BorrowController::class, 'runDueReminders']);

        Route::get('/contact-messages', [ContactMessageController::class, 'index']);
        Route::patch('/contact-messages/{contactMessage}', [ContactMessageController::class, 'update']);
    });
});
