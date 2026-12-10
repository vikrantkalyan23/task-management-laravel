<?php

namespace Database\Seeders;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (!app()->environment('local')) {
            return;
        }

        $admin = User::updateOrCreate(
            ['email' => 'admin@example.test'],
            ['name' => 'Demo Admin', 'password' => Hash::make('Password123!'), 'role' => 'ADMIN']
        );
        $user = User::updateOrCreate(
            ['email' => 'user@example.test'],
            ['name' => 'Demo User', 'password' => Hash::make('Password123!'), 'role' => 'USER']
        );

        $project = Project::firstOrCreate(
            ['name' => 'Ascencia Website Refresh'],
            [
                'description' => 'Plan and deliver the website refresh.',
                'start_date' => now()->toDateString(),
                'end_date' => now()->addMonth()->toDateString(),
                'created_by' => $admin->id,
            ]
        );

        Task::firstOrCreate(
            ['project_id' => $project->id, 'title' => 'Prepare the project brief'],
            [
                'description' => 'Draft the scope, milestones, and review checklist.',
                'priority' => 'HIGH',
                'due_date' => now()->addDays(3),
                'assigned_user_id' => $user->id,
                'created_by' => $admin->id,
            ]
        );
    }
}
