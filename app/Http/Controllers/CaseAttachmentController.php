<?php

namespace App\Http\Controllers;

use App\Models\CaseEntry;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CaseAttachmentController extends Controller
{
    public function show(CaseEntry $caseEntry): StreamedResponse
    {
        abort_if($caseEntry->attachment_path === null, 404);

        return Storage::disk('local')->response($caseEntry->attachment_path, $caseEntry->attachment_name);
    }
}
