<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('books', function (Blueprint $table) {
            $table->id();
            $table->string('open_library_key')->nullable()->unique();
            $table->string('isbn', 32)->nullable()->index();
            $table->string('title');
            $table->string('author');
            $table->string('subject')->default('General');
            $table->unsignedSmallInteger('publication_year')->nullable();
            $table->unsignedInteger('editions_count')->default(1);
            $table->string('cover_url')->nullable();
            $table->text('description')->nullable();
            $table->unsignedInteger('total_copies')->default(1);
            $table->unsignedInteger('available_copies')->default(1);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('books');
    }
};
