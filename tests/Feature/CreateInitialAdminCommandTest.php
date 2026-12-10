<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CreateInitialAdminCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_creates_the_first_admin_with_a_hashed_password(): void
    {
        $this->artisan('app:create-admin')
            ->expectsQuestion('Admin name', 'Site Admin')
            ->expectsQuestion('Admin email', 'admin@example.test')
            ->expectsQuestion('Admin password', 'A-long-secret-password')
            ->expectsQuestion('Confirm password', 'A-long-secret-password')
            ->expectsOutput('Initial Admin account created.')
            ->assertExitCode(0);

        $admin = User::where('email', 'admin@example.test')->firstOrFail();
        $this->assertSame('ADMIN', $admin->role);
        $this->assertTrue(Hash::check('A-long-secret-password', $admin->password));
    }

    public function test_it_refuses_to_create_another_admin(): void
    {
        User::create([
            'name' => 'Existing Admin',
            'email' => 'existing@example.test',
            'password' => Hash::make('A-long-secret-password'),
            'role' => 'ADMIN',
        ]);

        $this->artisan('app:create-admin')
            ->expectsOutput('An Admin account already exists.')
            ->assertExitCode(1);

        $this->assertDatabaseCount('users', 1);
    }
}
