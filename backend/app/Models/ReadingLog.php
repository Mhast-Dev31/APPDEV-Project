<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReadingLog extends Model
{
    use HasFactory;

    public const SHELF_WANT_TO_READ = 'want_to_read';
    public const SHELF_CURRENTLY_READING = 'currently_reading';
    public const SHELF_ALREADY_READ = 'already_read';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'book_id',
        'shelf',
        'current_page',
        'total_pages',
        'notes',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'current_page' => 'integer',
            'total_pages' => 'integer',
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
