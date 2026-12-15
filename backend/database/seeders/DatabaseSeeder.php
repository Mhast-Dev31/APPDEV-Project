<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['email' => 'admin@example.com'],
            [
                'name' => 'Administrator',
                'password' => Hash::make('password123'),
                'email_verified_at' => now(),
            ]
        );
        if ($admin->role !== User::ROLE_ADMIN) {
            $admin->forceFill(['role' => User::ROLE_ADMIN])->save();
        }

        // Guarantee only the single administrator account holds admin privileges
        User::where('email', '!=', 'admin@example.com')
            ->where('role', User::ROLE_ADMIN)
            ->update(['role' => User::ROLE_PATRON]);

        $patron = User::firstOrCreate(
            ['email' => 'juan@example.com'],
            [
                'name' => 'Juan Luna',
                'password' => Hash::make('password123'),
                'email_verified_at' => now(),
            ]
        );
        if ($patron->role !== User::ROLE_PATRON) {
            $patron->forceFill(['role' => User::ROLE_PATRON])->save();
        }

        $this->call(BookSeeder::class);
    }
}
