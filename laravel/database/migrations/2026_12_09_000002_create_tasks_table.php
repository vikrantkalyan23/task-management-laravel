<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->restrictOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->enum('status', ['PENDING', 'IN_PROGRESS', 'DONE', 'OVERDUE', 'CLOSED'])->default('PENDING');
            $table->enum('priority', ['LOW', 'MEDIUM', 'HIGH'])->default('MEDIUM');
            $table->dateTime('due_date');
            $table->foreignId('assigned_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->index(['status', 'due_date'], 'idx_tasks_status_due');
            $table->index('assigned_user_id', 'idx_tasks_assigned_user');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
