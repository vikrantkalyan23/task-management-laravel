<?php

namespace App\Services;

use App\Models\Task;
use Illuminate\Validation\ValidationException;

class TaskStatusService
{
    public function change(Task $task, string $status): Task
    {
        if (!in_array($status, ['PENDING', 'IN_PROGRESS', 'DONE'], true)) {
            throw ValidationException::withMessages([
                'status' => ['Use the dedicated overdue worker or admin close action for this status.'],
            ]);
        }

        if (in_array($task->status, ['DONE', 'CLOSED'], true)) {
            throw ValidationException::withMessages([
                'status' => ['Completed or closed tasks cannot be reopened.'],
            ]);
        }

        if ($task->status === 'OVERDUE' && $status === 'IN_PROGRESS') {
            throw ValidationException::withMessages([
                'status' => ['An overdue task cannot be moved back to in progress.'],
            ]);
        }

        $task->status = $status;
        $task->save();

        return $task->fresh(['project', 'assignee:id,name,email']);
    }

    public function closeOverdue(Task $task): Task
    {
        if ($task->status !== 'OVERDUE') {
            throw ValidationException::withMessages([
                'status' => ['Only overdue tasks can be closed.'],
            ]);
        }

        $task->status = 'CLOSED';
        $task->save();

        return $task->fresh(['project', 'assignee:id,name,email']);
    }
}
