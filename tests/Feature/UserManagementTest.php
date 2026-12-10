<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $member;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::create([
            'name' => 'Admin',
            'email' => 'admin@example.test',
            'password' => Hash::make('Password123!'),
            'role' => 'ADMIN',
        ]);
        $this->member = User::create([
            'name' => 'Member',
            'email' => 'member@example.test',
            'password' => Hash::make('Password123!'),
            'role' => 'USER',
        ]);
    }

    public function test_admin_can_create_a_regular_user_with_a_hashed_password(): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/v1/users', [
                'name' => 'New Member',
                'email' => 'new@example.test',
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
                'role' => 'ADMIN',
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'New Member')
            ->assertJsonPath('data.role', 'USER')
            ->assertJsonMissingPath('data.password');

        $newUser = User::where('email', 'new@example.test')->firstOrFail();
        $this->assertTrue(Hash::check('Password123!', $newUser->password));
    }

    public function test_admin_can_edit_a_regular_user_and_reset_their_password(): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/users/{$this->member->id}", [
                'name' => 'Updated Member',
                'email' => 'updated@example.test',
                'password' => 'NewPassword123!',
                'password_confirmation' => 'NewPassword123!',
                'role' => 'ADMIN',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Updated Member')
            ->assertJsonPath('data.email', 'updated@example.test')
            ->assertJsonPath('data.role', 'USER');

        $this->assertTrue(Hash::check('NewPassword123!', $this->member->fresh()->password));
    }

    public function test_non_admin_cannot_create_or_edit_users(): void
    {
        $this->actingAs($this->member, 'sanctum')
            ->postJson('/api/v1/users', [
                'name' => 'Unauthorized',
                'email' => 'unauthorized@example.test',
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
            ])
            ->assertForbidden();

        $this->actingAs($this->member, 'sanctum')
            ->patchJson("/api/v1/users/{$this->member->id}", [
                'name' => 'Unauthorized',
                'email' => $this->member->email,
            ])
            ->assertForbidden();
    }

    public function test_admin_cannot_edit_another_admin_account(): void
    {
        $otherAdmin = User::create([
            'name' => 'Other Admin',
            'email' => 'other-admin@example.test',
            'password' => Hash::make('Password123!'),
            'role' => 'ADMIN',
        ]);

        $this->actingAs($this->admin, 'sanctum')
            ->patchJson("/api/v1/users/{$otherAdmin->id}", [
                'name' => 'Changed Admin',
                'email' => 'changed-admin@example.test',
            ])
            ->assertForbidden();

        $this->assertSame('Other Admin', $otherAdmin->fresh()->name);
    }

    public function test_unauthenticated_requests_cannot_create_or_edit_users(): void
    {
        $this->postJson('/api/v1/users', [
            'name' => 'Unauthorized',
            'email' => 'unauthorized@example.test',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])->assertUnauthorized();

        $this->patchJson("/api/v1/users/{$this->member->id}", [
            'name' => 'Unauthorized',
            'email' => $this->member->email,
        ])->assertUnauthorized();
    }

    public function test_user_creation_requires_a_unique_email_and_confirmed_password(): void
    {
        $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/v1/users', [
                'name' => 'Duplicate',
                'email' => $this->member->email,
                'password' => 'Password123!',
                'password_confirmation' => 'DoesNotMatch123!',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_demo_accounts_are_not_seeded_outside_local_environment(): void
    {
        $this->app->detectEnvironment(fn () => 'production');
        $this->seed(DatabaseSeeder::class);

        $this->assertSame('Admin', $this->admin->fresh()->name);
        $this->assertDatabaseMissing('users', ['email' => 'user@example.test']);
        $this->assertDatabaseMissing('projects', ['name' => 'Ascencia Website Refresh']);
    }
}
