<?php

namespace App\Http\Controllers;

use App\Models\ReadingLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReadingLogController extends Controller
{
    /**
     * List the authenticated user's reading log entries.
     */
    public function index(Request $request): JsonResponse
    {
        $logs = ReadingLog::query()
            ->with('book')
            ->where('user_id', $request->user()->id)
            ->latest('updated_at')
            ->get();

        return response()->json([
            'reading_logs' => $logs,
        ]);
    }

    /**
     * Add or update a book on the user's reading shelf.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'book_id' => 'required|integer|exists:books,id',
            'shelf' => 'required|in:want_to_read,currently_reading,already_read',
            'current_page' => 'nullable|integer|min:0|max:50000',
            'total_pages' => 'nullable|integer|min:1|max:50000',
            'notes' => 'nullable|string|max:1500',
        ]);

        $totalPages = $validated['total_pages'] ?? null;
        $currentPage = $validated['current_page'] ?? 0;
        if ($totalPages !== null && $currentPage > $totalPages) {
            $currentPage = $totalPages;
        }

        $log = ReadingLog::updateOrCreate(
            [
                'user_id' => $request->user()->id,
                'book_id' => $validated['book_id'],
            ],
            [
                'shelf' => $validated['shelf'],
                'current_page' => $currentPage,
                'total_pages' => $totalPages,
                'notes' => $validated['notes'] ?? null,
            ]
        );

        return response()->json([
            'message' => 'Reading log saved',
            'reading_log' => $log->load('book'),
        ], 201);
    }

    /**
     * Update shelf, page progress, or notes on an existing reading log.
     */
    public function update(Request $request, ReadingLog $readingLog): JsonResponse
    {
        if ($readingLog->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Forbidden',
            ], 403);
        }

        $validated = $request->validate([
            'shelf' => 'sometimes|required|in:want_to_read,currently_reading,already_read',
            'current_page' => 'nullable|integer|min:0|max:50000',
            'total_pages' => 'nullable|integer|min:1|max:50000',
            'notes' => 'nullable|string|max:1500',
        ]);

        $effectiveTotal = array_key_exists('total_pages', $validated)
            ? $validated['total_pages']
            : $readingLog->total_pages;

        if ($effectiveTotal !== null && isset($validated['current_page']) && $validated['current_page'] > $effectiveTotal) {
            $validated['current_page'] = $effectiveTotal;
        }

        $readingLog->update($validated);

        return response()->json([
            'message' => 'Reading log updated',
            'reading_log' => $readingLog->fresh('book'),
        ]);
    }

    /**
     * Remove a book from the user's reading log.
     */
    public function destroy(Request $request, ReadingLog $readingLog): JsonResponse
    {
        if ($readingLog->user_id !== $request->user()->id) {
            return response()->json([
                'message' => 'Forbidden',
            ], 403);
        }

        $readingLog->delete();

        return response()->json([
            'message' => 'Removed from reading log',
        ]);
    }
}
