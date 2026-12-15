<?php

namespace App\Http\Controllers;

use App\Models\SessionAttachment;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SessionAttachmentController extends Controller
{
    public function show(SessionAttachment $sessionAttachment): StreamedResponse
    {
        return Storage::disk('local')->response($sessionAttachment->path, $sessionAttachment->name);
    }
}
