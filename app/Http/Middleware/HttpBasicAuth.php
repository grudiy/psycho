<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class HttpBasicAuth
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $username = (string) config('http_basic.username');
        $password = (string) config('http_basic.password');

        if ($username === '' || $password === '') {
            return response('HTTP Basic Auth is not configured.', 503);
        }

        $providedUsername = (string) $request->getUser();
        $providedPassword = (string) $request->getPassword();

        if (! hash_equals($username, $providedUsername) || ! hash_equals($password, $providedPassword)) {
            return response('Authentication required.', 401, [
                'WWW-Authenticate' => 'Basic realm="Psycho casebook", charset="UTF-8"',
            ]);
        }

        return $next($request);
    }
}
