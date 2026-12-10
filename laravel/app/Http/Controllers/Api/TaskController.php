<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\TaskStatusService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TaskController extends Controller
{
    public function index(Request $request)
    {
        $tasks = Task::with(['project:id,name', 'assignee:id,name,email'])
            ->when(!$request->user()->isAdmin(), fn ($query) => $query->where('assigned_user_id', $request->user()->id))
            ->orderByDesc('created_at')
            ->paginate(15);

        return $this->success($tasks);
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only admins can create tasks.');

        $validated = $request->validate([
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'priority' => ['required', Rule::in(Task::PRIORITIES)],
            'due_date' => ['required', 'date'],
            'assigned_user_id' => [
                'required',
                'integer',
                Rule::exists('users', 'id')->where(fn ($query) => $query->where('role', 'USER')),
            ],
        ]);

        $task = Task::create($validated + [
            'created_by' => $request->user()->id,
            'status' => 'PENDING',
        ]);

        return $this->success($task->load(['project', 'assignee:id,name,email']), 'Task created successfully', 201);
    }

    public function show(Request $request, Task $task)
    {
        $this->authorizeView($request, $task);

        return $this->success($task->load(['project', 'assignee:id,name,email']));
    }

    public function update(Request $request, Task $task)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only admins can update task details.');

        $validated = $request->validate([
            'project_id' => ['sometimes', 'required', 'integer', 'exists:projects,id'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'priority' => ['sometimes', 'required', Rule::in(Task::PRIORITIES)],
            'due_date' => ['sometimes', 'required', 'date'],
            'assigned_user_id' => [
                'sometimes',
                'required',
                'integer',
                Rule::exists('users', 'id')->where(fn ($query) => $query->where('role', 'USER')),
            ],
        ]);

        $task->update($validated);

        return $this->success($task->fresh(['project', 'assignee:id,name,email']), 'Task updated successfully');
    }

    public function status(Request $request, Task $task, TaskStatusService $statuses)
    {
        $this->authorizeView($request, $task);

        $validated = $request->validate([
            'status' => ['required', Rule::in(Task::STATUSES)],
        ]);

        $updated = DB::transaction(function () use ($task, $validated, $statuses) {
            $lockedTask = Task::whereKey($task->id)->lockForUpdate()->firstOrFail();

            return $statuses->change($lockedTask, $validated['status']);
        });

        return $this->success($updated, 'Task status updated successfully');
    }

    public function close(Request $request, Task $task, TaskStatusService $statuses)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only admins can close overdue tasks.');

        $updated = DB::transaction(function () use ($task, $statuses) {
            $lockedTask = Task::whereKey($task->id)->lockForUpdate()->firstOrFail();

            return $statuses->closeOverdue($lockedTask);
        });

        return $this->success($updated, 'Overdue task closed successfully');
    }

    private function authorizeView(Request $request, Task $task): void
    {
        abort_unless(
            $request->user()->isAdmin() || (int) $task->assigned_user_id === (int) $request->user()->id,
            403,
            'You do not have access to this task.'
        );
    }
}
