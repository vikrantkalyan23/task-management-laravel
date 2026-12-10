<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Task extends Model
{
    use HasFactory;

    public const STATUSES = ['PENDING', 'IN_PROGRESS', 'DONE', 'OVERDUE', 'CLOSED'];
    public const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

    protected $fillable = [
        'project_id',
        'title',
        'description',
        'status',
        'priority',
        'due_date',
        'assigned_user_id',
        'created_by',
    ];

    protected $casts = ['due_date' => 'datetime'];

    public function project()
    {
        return $this->belongsTo(Project::class);
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
