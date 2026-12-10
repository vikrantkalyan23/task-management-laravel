<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TaskAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $user;
    private Project $project;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Admin',
            'email' => 'admin@example.test',
            'password' => bcrypt('Password123!'),
            'role' => 'ADMIN',
        ]);
        $this->user = User::create([
            'name' => 'Member',
            'email' => 'member@example.test',
            'password' => bcrypt('Password123!'),
            'role' => 'USER',
        ]);
        $this->project = Project::create([
            'name' => 'Launch',
            'created_by' => $this->admin->id,
        ]);
    }

    public function test_users_only_receive_their_own_tasks(): void
    {
        $own = $this->makeTask($this->user);
        $this->makeTask(User::create([
            'name' => 'Other',
            'email' => 'other@example.test',
            'password' => bcrypt('Password123!'),
            'role' => 'USER',
        ]));

        $this->actingAs($this->user, 'sanctum')
            ->getJson('/api/v1/tasks')
            ->assertOk()
            ->assertJsonPath('data.data.0.id', $own->id)
            ->assertJsonCount(1, 'data.data');
    }

    public function test_users_cannot_create_projects(): void
    {
        $this->actingAs($this->user, 'sanctum')
            ->postJson('/api/v1/projects', ['name' => 'Forbidden'])
            ->assertForbidden();
    }

    public function test_invalid_login_returns_unauthorized_without_issuing_a_token(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'email' => $this->user->email,
            'password' => 'incorrect',
        ])->assertUnauthorized()
            ->assertJsonPath('success', false);

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_assigned_user_can_complete_a_task(): void
    {
        $task = $this->makeTask($this->user);

        $this->actingAs($this->user, 'sanctum')
            ->patchJson("/api/v1/tasks/{$task->id}/status", ['status' => 'DONE'])
            ->assertOk()
            ->assertJsonPath('data.status', 'DONE');
    }

    public function test_admin_can_create_and_assign_a_task(): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/v1/tasks', [
                'project_id' => $this->project->id,
                'title' => 'Prepare demo',
                'priority' => 'HIGH',
                'due_date' => now()->addDay()->toDateTimeString(),
                'assigned_user_id' => $this->user->id,
            ])->assertCreated()
            ->assertJsonPath('data.assigned_user_id', $this->user->id)
            ->assertJsonPath('data.status', 'PENDING');
    }

    public function test_overdue_task_cannot_be_moved_back_to_in_progress(): void
    {
        $task = $this->makeTask($this->user, 'OVERDUE');

        $this->actingAs($this->user, 'sanctum')
            ->patchJson("/api/v1/tasks/{$task->id}/status", ['status' => 'IN_PROGRESS'])
            ->assertUnprocessable()
            ->assertJsonPath('success', false);
    }

    public function test_only_admin_can_close_an_overdue_task(): void
    {
        $task = $this->makeTask($this->user, 'OVERDUE');

        $this->actingAs($this->user, 'sanctum')
            ->postJson("/api/v1/tasks/{$task->id}/close")
            ->assertForbidden();

        $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/v1/tasks/{$task->id}/close")
            ->assertOk()
            ->assertJsonPath('data.status', 'CLOSED');
    }

    public function test_public_registration_is_disabled(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'New Member',
            'email' => 'new@example.test',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => 'ADMIN',
        ])->assertNotFound();

        $this->assertDatabaseMissing('users', ['email' => 'new@example.test']);
    }

    private function makeTask(User $assignee, string $status = 'PENDING'): Task
    {
        return Task::create([
            'project_id' => $this->project->id,
            'title' => 'Test task',
            'status' => $status,
            'priority' => 'MEDIUM',
            'due_date' => now()->addDay(),
            'assigned_user_id' => $assignee->id,
            'created_by' => $this->admin->id,
        ]);
    }
}
