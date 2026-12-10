<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

Artisan::command('about:assignment', function () {
    $this->info('Task & Project Management API');
})->purpose('Display application information');

Artisan::command('app:create-admin', function () {
    if (User::where('role', 'ADMIN')->exists()) {
        $this->error('An Admin account already exists.');

        return 1;
    }

    $validator = Validator::make([
        'name' => $this->ask('Admin name'),
        'email' => $this->ask('Admin email'),
        'password' => $this->secret('Admin password'),
        'password_confirmation' => $this->secret('Confirm password'),
    ], [
        'name' => ['required', 'string', 'max:255'],
        'email' => ['required', 'email', 'max:255', 'unique:users,email'],
        'password' => ['required', 'string', 'min:12', 'confirmed'],
    ]);

    if ($validator->fails()) {
        foreach ($validator->errors()->all() as $error) {
            $this->error($error);
        }

        return 1;
    }

    $data = $validator->validated();
    User::create([
        'name' => $data['name'],
        'email' => $data['email'],
        'password' => Hash::make($data['password']),
        'role' => 'ADMIN',
    ]);

    $this->info('Initial Admin account created.');

    return 0;
})->purpose('Create the first Admin account');
