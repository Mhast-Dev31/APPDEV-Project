<?php

namespace App\Console\Commands;

use App\Services\WaitlistService;
use Illuminate\Console\Command;

class SendDueDateReminders extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'library:send-due-reminders';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create automated alerts for borrowed books due within 48 hours or overdue';

    public function handle(WaitlistService $waitlistService): int
    {
        $count = $waitlistService->sendDueDateReminders();
        $this->info("Sent {$count} due-date reminder alert(s).");

        return self::SUCCESS;
    }
}
