<?php

namespace App\Http\Controllers;

use App\Models\ClientCase;
use App\Models\TherapySession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class TherapySessionController extends Controller
{
    public function store(Request $request, ClientCase $clientCase): JsonResponse
    {
        $data = $request->validate([
            'summary' => ['nullable', 'string', 'max:12000'],
            'action_plan' => ['nullable', 'string', 'max:5000'],
            'tags' => ['nullable', 'array', 'max:20'],
            'tags.*' => ['nullable', 'string', 'max:40'],
            'attachments' => ['nullable', 'array', 'max:10'],
            'attachments.*' => ['image', 'max:10240'],
        ]);

        $attachments = $data['attachments'] ?? [];
        unset($data['attachments']);
        $data['tags'] = array_values(array_unique(array_filter($data['tags'] ?? [], fn (?string $tag): bool => $tag !== null && $tag !== '')));
        $session = $clientCase->sessions()->create(['id' => Str::random(10), 'session_date' => now()->toDateString(), ...$data]);
        $this->storeAttachments($session, $attachments);

        return response()->json($session->load('attachments'), 201);
    }

    public function update(Request $request, ClientCase $clientCase, TherapySession $therapySession): JsonResponse
    {
        abort_unless($therapySession->client_case_id === $clientCase->id, 404);

        $data = $request->validate([
            'summary' => ['nullable', 'string', 'max:12000'],
            'action_plan' => ['nullable', 'string', 'max:5000'],
            'tags' => ['nullable', 'array', 'max:20'],
            'tags.*' => ['nullable', 'string', 'max:40'],
            'attachments' => ['nullable', 'array', 'max:10'],
            'attachments.*' => ['image', 'max:10240'],
        ]);

        $attachments = $data['attachments'] ?? [];
        unset($data['attachments']);
        $data['tags'] = array_values(array_unique(array_filter($data['tags'] ?? [], fn (?string $tag): bool => $tag !== null && $tag !== '')));
        $therapySession->update($data);
        $this->storeAttachments($therapySession, $attachments);

        return response()->json($therapySession->load('attachments'));
    }

    public function destroy(ClientCase $clientCase, TherapySession $therapySession): JsonResponse
    {
        abort_unless($therapySession->client_case_id === $clientCase->id, 404);

        $paths = $therapySession->attachments()->pluck('path')->all();
        $therapySession->delete();
        Storage::disk('local')->delete($paths);

        return response()->json([
            'message' => 'Session deleted.',
        ]);
    }

    public function labels(): JsonResponse
    {
        $labels = TherapySession::query()->whereNotNull('tags')->pluck('tags')->flatten()->filter()->unique(fn (string $tag): string => mb_strtolower($tag))->sort()->values();

        return response()->json($labels);
    }

    /**
     * @param  array<int, UploadedFile>  $attachments
     */
    private function storeAttachments(TherapySession $session, array $attachments): void
    {
        foreach ($attachments as $attachment) {
            $session->attachments()->create([
                'id' => Str::random(10),
                'path' => $attachment->store('session-attachments'),
                'name' => $attachment->getClientOriginalName(),
                'mime' => $attachment->getMimeType() ?? 'application/octet-stream',
            ]);
        }
    }
}
