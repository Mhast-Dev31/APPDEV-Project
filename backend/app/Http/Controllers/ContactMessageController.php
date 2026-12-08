<?php

namespace App\Http\Controllers;

use App\Models\ContactMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContactMessageController extends Controller
{
    /**
     * Store a patron contact inquiry in the database.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'subject' => 'required|string|max:255',
            'message' => 'required|string|max:3000',
        ]);

        $inquiry = ContactMessage::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'subject' => $validated['subject'],
            'message' => $validated['message'],
            'status' => ContactMessage::STATUS_OPEN,
        ]);

        return response()->json([
            'message' => 'Your library inquiry has been saved for review.',
            'inquiry' => $inquiry,
        ], 201);
    }

    /**
     * List submitted contact inquiries for review.
     */
    public function index(): JsonResponse
    {
        $inquiries = ContactMessage::query()
            ->latest('id')
            ->get();

        return response()->json([
            'inquiries' => $inquiries,
        ]);
    }

    /**
     * Update inquiry resolution status.
     */
    public function update(Request $request, ContactMessage $contactMessage): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:open,resolved',
        ]);

        $contactMessage->update($validated);

        return response()->json([
            'message' => 'Inquiry status updated',
            'inquiry' => $contactMessage->fresh(),
        ]);
    }
}
