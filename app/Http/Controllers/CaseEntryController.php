<?php

namespace App\Http\Controllers;

use App\Models\CaseEntry;
use App\Models\ClientCase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CaseEntryController extends Controller
{
    public function store(Request $request, ClientCase $clientCase): JsonResponse
    {
        $data = $request->validate([
            'therapy_session_id' => ['nullable', 'ulid', 'exists:therapy_sessions,id'],
            'type' => ['required', 'in:dream,drawing,note'],
            'title' => ['required', 'string', 'max:160'],
            'content' => ['nullable', 'string', 'max:12000'],
            'tags' => ['nullable', 'array', 'max:20'],
            'tags.*' => ['string', 'max:40'],
            'occurred_at' => ['nullable', 'date'],
            'attachment' => ['nullable', 'file', 'image', 'max:10240'],
        ]);

        if (! empty($data['therapy_session_id'])) {
            abort_unless($clientCase->sessions()->whereKey($data['therapy_session_id'])->exists(), 422);
        }

        $attachment = $request->file('attachment');
        unset($data['attachment']);

        if ($attachment !== null) {
            $data['attachment_path'] = $attachment->store('case-attachments');
            $data['attachment_name'] = $attachment->getClientOriginalName();
            $data['attachment_mime'] = $attachment->getMimeType();
        }

        $entry = $clientCase->entries()->create(['id' => Str::random(10), ...$data]);

        return response()->json($entry, 201);
    }

    public function update(Request $request, ClientCase $clientCase, CaseEntry $caseEntry): JsonResponse
    {
        abort_unless($caseEntry->client_case_id === $clientCase->id, 404);

        $data = $request->validate([
            'therapy_session_id' => ['nullable', 'ulid', 'exists:therapy_sessions,id'],
            'type' => ['required', 'in:dream,drawing,note'],
            'title' => ['required', 'string', 'max:160'],
            'content' => ['nullable', 'string', 'max:12000'],
            'tags' => ['nullable', 'array', 'max:20'],
            'tags.*' => ['string', 'max:40'],
            'occurred_at' => ['nullable', 'date'],
            'attachment' => ['nullable', 'file', 'image', 'max:10240'],
        ]);

        if (! empty($data['therapy_session_id'])) {
            abort_unless($clientCase->sessions()->whereKey($data['therapy_session_id'])->exists(), 422);
        }

        $attachment = $request->file('attachment');
        unset($data['attachment']);

        if ($attachment !== null) {
            if ($caseEntry->attachment_path !== null) {
                Storage::disk('local')->delete($caseEntry->attachment_path);
            }

            $data['attachment_path'] = $attachment->store('case-attachments');
            $data['attachment_name'] = $attachment->getClientOriginalName();
            $data['attachment_mime'] = $attachment->getMimeType();
        }

        $caseEntry->update($data);

        return response()->json($caseEntry);
    }
}
