<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use Illuminate\Http\Request;

class ProjectController extends Controller
{
    public function index(Request $request)
    {
        $projects = Project::query()
            ->withCount([
                'tasks' => fn ($query) => $query->when(
                    !$request->user()->isAdmin(),
                    fn ($tasks) => $tasks->where('assigned_user_id', $request->user()->id)
                ),
            ])
            ->orderByDesc('created_at');

        if (!$request->user()->isAdmin()) {
            $projects->whereHas('tasks', fn ($query) => $query->where('assigned_user_id', $request->user()->id));
        }

        return $this->success($projects->paginate(15));
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only admins can create projects.');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);

        $project = Project::create($validated + ['created_by' => $request->user()->id]);

        return $this->success($project, 'Project created successfully', 201);
    }

    public function show(Request $request, Project $project)
    {
        if (!$request->user()->isAdmin()) {
            abort_unless(
                $project->tasks()->where('assigned_user_id', $request->user()->id)->exists(),
                403,
                'You do not have access to this project.'
            );
        }

        return $this->success($project->load([
            'tasks' => fn ($query) => $query
                ->when(!$request->user()->isAdmin(), fn ($tasks) => $tasks->where('assigned_user_id', $request->user()->id))
                ->with(['assignee:id,name,email'])
                ->orderByDesc('created_at'),
        ]));
    }

    public function update(Request $request, Project $project)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only admins can update projects.');

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string'],
            'start_date' => ['sometimes', 'nullable', 'date'],
            'end_date' => ['sometimes', 'nullable', 'date', 'after_or_equal:start_date'],
        ]);

        $project->update($validated);

        return $this->success($project->fresh(), 'Project updated successfully');
    }

    public function destroy(Request $request, Project $project)
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only admins can delete projects.');
        abort_if($project->tasks()->exists(), 409, 'Remove the project tasks before deleting this project.');

        $project->delete();

        return $this->success(null, 'Project deleted successfully');
    }
}
