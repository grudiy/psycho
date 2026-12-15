<?php

use App\Http\Controllers\ClientCaseController;
use App\Http\Controllers\LabelController;
use App\Http\Controllers\SessionAttachmentController;
use App\Http\Controllers\TherapySessionController;
use Illuminate\Support\Facades\Route;

Route::middleware('http.basic')->group(function (): void {
    Route::view('/', 'app');
    Route::view('/case/{clientCase}-session-add', 'app');
    Route::view('/case/{clientCase}/session/new', 'app');
    Route::view('/case/{clientCase}/session/{therapySession}', 'app');
    Route::view('/case/{clientCase}', 'app');

    Route::prefix('api')->group(function (): void {
        Route::get('/cases', [ClientCaseController::class, 'index']);
        Route::post('/cases', [ClientCaseController::class, 'store']);
        Route::get('/cases/{clientCase}', [ClientCaseController::class, 'show']);
        Route::put('/cases/{clientCase}', [ClientCaseController::class, 'update']);
        Route::delete('/cases/{clientCase}', [ClientCaseController::class, 'destroy']);
        Route::get('/labels', [LabelController::class, 'index']);
        Route::post('/labels', [LabelController::class, 'store']);
        Route::put('/labels/{label}', [LabelController::class, 'update']);
        Route::get('/tags', [TherapySessionController::class, 'labels']);
        Route::post('/cases/{clientCase}/sessions', [TherapySessionController::class, 'store']);
        Route::put('/cases/{clientCase}/sessions/{therapySession}', [TherapySessionController::class, 'update']);
        Route::delete('/cases/{clientCase}/sessions/{therapySession}', [TherapySessionController::class, 'destroy']);
        Route::get('/session-attachments/{sessionAttachment}', [SessionAttachmentController::class, 'show']);
    });
});
