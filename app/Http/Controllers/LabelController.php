<?php

namespace App\Http\Controllers;

use App\Models\Label;
use App\Models\TherapySession;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LabelController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(Label::query()->orderBy('name')->get());
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge(['name' => trim((string) $request->input('name', ''))]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:40'],
            'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);

        if ($this->nameExists($data['name'])) {
            throw ValidationException::withMessages(['name' => ['A label with this name already exists.']]);
        }

        $label = Label::query()->create(['id' => Str::random(10), ...$data]);

        return response()->json($label, 201);
    }

    public function update(Request $request, Label $label): JsonResponse
    {
        $request->merge(['name' => trim((string) $request->input('name', ''))]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:40'],
            'color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ]);

        if ($this->nameExists($data['name'], $label)) {
            throw ValidationException::withMessages(['name' => ['A label with this name already exists.']]);
        }

        $previousName = $label->name;

        DB::transaction(function () use ($data, $label, $previousName): void {
            $label->update($data);

            if ($previousName === $data['name']) {
                return;
            }

            TherapySession::query()->whereNotNull('tags')->each(function (TherapySession $session) use ($data, $previousName): void {
                $tags = $session->tags ?? [];
                $renamedTags = array_map(
                    fn (string $tag): string => mb_strtolower($tag) === mb_strtolower($previousName) ? $data['name'] : $tag,
                    $tags,
                );

                if ($tags !== $renamedTags) {
                    $session->tags = $renamedTags;
                    $session->save();
                }
            });
        });

        return response()->json([
            'label' => $label->refresh(),
            'previous_name' => $previousName,
        ]);
    }

    private function nameExists(string $name, ?Label $except = null): bool
    {
        $query = Label::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($name)]);

        if ($except !== null) {
            $query->where('id', '!=', $except->getKey());
        }

        return $query->exists();
    }
}
