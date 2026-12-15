<?php

namespace App\Http\Controllers;

use App\Models\ClientCase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ClientCaseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $cases = ClientCase::query()
            ->withCount('sessions')
            ->withMax('sessions', 'session_date')
            ->when($request->filled('search'), fn ($query) => $query->whereRaw('LOWER(nickname) LIKE ?', ['%'.mb_strtolower((string) $request->input('search')).'%']))
            ->orderByRaw('sessions_max_session_date DESC NULLS LAST')
            ->latest('updated_at')
            ->get();

        return response()->json($cases);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'nickname' => ['required', 'string', 'max:80'],
            'gender' => ['nullable', 'string', 'max:40'],
            'birth_year' => ['nullable', 'integer', 'min:1900', 'max:'.now()->year],
            'intro' => ['nullable', 'string', 'max:500'],
        ]);

        $case = ClientCase::create(['id' => Str::random(10), ...$data]);

        return response()->json($case, 201);
    }

    public function show(ClientCase $clientCase): JsonResponse
    {
        return response()->json([
            'case' => $clientCase,
            'sessions' => $clientCase->sessions()->with('attachments')->orderByDesc('session_date')->get(),
        ]);
    }

    public function update(Request $request, ClientCase $clientCase): JsonResponse
    {
        $data = $request->validate([
            'nickname' => ['required', 'string', 'max:80'],
            'gender' => ['nullable', 'string', 'max:40'],
            'birth_year' => ['nullable', 'integer', 'min:1900', 'max:'.now()->year],
            'intro' => ['nullable', 'string', 'max:500'],
            'is_archived' => ['sometimes', 'boolean'],
        ]);

        $clientCase->update($data);

        return response()->json($clientCase);
    }

    public function destroy(Request $request, ClientCase $clientCase): JsonResponse
    {
        $data = $request->validate([
            'confirmation' => ['required', 'string'],
        ]);

        if (! hash_equals($clientCase->nickname, $data['confirmation'])) {
            return response()->json([
                'message' => 'The confirmation name does not match this case.',
                'errors' => ['confirmation' => ['Enter the case name exactly to confirm deletion.']],
            ], 422);
        }

        $attachmentPaths = $clientCase->sessions()->with('attachments')->get()->flatMap(fn ($session) => $session->attachments->pluck('path'))->all();
        $attachmentPaths = [...$attachmentPaths, ...$clientCase->entries()->whereNotNull('attachment_path')->pluck('attachment_path')->all()];

        DB::transaction(function () use ($clientCase): void {
            $clientCase->delete();
        });

        Storage::disk('local')->delete($attachmentPaths);

        return response()->json(['message' => 'Case deleted.']);
    }
}
