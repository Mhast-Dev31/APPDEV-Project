<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserNotification extends Model
{
    use HasFactory;

    public const TYPE_BORROW_CONFIRMED = 'borrow_confirmed';
    public const TYPE_WAITLIST_JOINED = 'waitlist_joined';
    public const TYPE_WAITLIST_PROMOTED = 'waitlist_promoted';
    public const TYPE_BOOK_RETURNED = 'book_returned';
    public const TYPE_DUE_REMINDER = 'due_reminder';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'book_id',
        'type',
        'title',
        'message',
        'is_read',
        'read_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_read' => 'boolean',
            'read_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }
}
