<?php

namespace App\Http\Controllers;

use App\Models\Property;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;

class TechnicianInvitationController extends Controller
{


    public function index(Request $request): JsonResponse
    {
        $now = now();

        $invitations = DB::table('technician_invitations as invitations')
            ->join('properties', 'properties.id', '=', 'invitations.property_id')
            ->where('properties.manager_id', $request->user()->id)
            ->orderByDesc('invitations.id')
            ->get([
                'invitations.id',
                'invitations.email',
                'invitations.property_id',
                'properties.name as property_name',
                'invitations.expires_at',
                'invitations.accepted_at',
                'invitations.revoked_at',
            ])
            ->map(function ($invitation) use ($now) {
                $expiresAt = Carbon::parse($invitation->expires_at);

                if ($invitation->accepted_at !== null) {
                    $status = 'accepted';
                } elseif ($invitation->revoked_at !== null) {
                    $status = 'revoked';
                } elseif ($expiresAt->lte($now)) {
                    $status = 'expired';
                } else {
                    $status = 'pending';
                }

                return [
                    'id' => $invitation->id,
                    'email' => $invitation->email,
                    'property_id' => $invitation->property_id,
                    'property_name' => $invitation->property_name,
                    'expires_at' => $expiresAt->toIso8601String(),
                    'status' => $status,
                ];
            });

        return response()->json(['data' => $invitations]);
    }


    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'property_id' => ['required', 'integer', 'min:1'],
            'email' => ['required', 'string', 'email', 'max:255'],
        ]);

        $managerId = $request->user()->id;

        $property = Property::query()
            ->where('manager_id', $managerId)
            ->findOrFail($validated['property_id']);

        $email = Str::lower($validated['email']);

        if (User::query()->whereRaw('LOWER(email) = ?', [$email])->exists()) {
            throw ValidationException::withMessages([
                'email' => ['An account already exists for this email address.'],
            ]);
        }

        $token = bin2hex(random_bytes(32));
        $now = now();
        $expiresAt = $now->copy()->addHours(48);

        $invitationId = DB::table('technician_invitations')->insertGetId([
            'property_id' => $property->id,
            'invited_by' => $managerId,
            'email' => $email,
            'token_hash' => hash('sha256', $token),
            'expires_at' => $expiresAt,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json([
            'id' => $invitationId,
            'property_id' => $property->id,
            'email' => $email,
            'expires_at' => $expiresAt->toIso8601String(),
            'invitation_path' => "/#technician-invite={$token}",
        ], 201)->header('Cache-Control', 'no-store');
    }

    public function accept(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'regex:/\A[a-f0-9]{64}\z/'],
            'name' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'min:12', 'max:72', 'confirmed'],
        ]);

        $passwordHash = Hash::make($validated['password']);

        return DB::transaction(function () use ($validated, $passwordHash) {
            $invitation = DB::table('technician_invitations')
                ->where('token_hash', hash('sha256', $validated['token']))
                ->lockForUpdate()
                ->first();

            if (
                !$invitation
                || $invitation->accepted_at !== null
                || $invitation->revoked_at !== null
                || Carbon::parse($invitation->expires_at)->lte(now())
            ) {
                return response()->json([
                    'message' => 'This invitation is invalid, expired, revoked, or already used.',
                ], 422);
            }

            $property = Property::query()
                ->whereKey($invitation->property_id)
                ->where('manager_id', $invitation->invited_by)
                ->sharedLock()
                ->first();

            if (!$property) {
                return response()->json([
                    'message' => 'This invitation is no longer valid.',
                ], 422);
            }

            $technician = new User;
            $technician->name = $validated['name'];
            $technician->email = $invitation->email;
            $technician->password = $passwordHash;

            try {
                $technician->save();
            } catch (UniqueConstraintViolationException) {
                throw ValidationException::withMessages([
                    'email' => ['An account already exists for this email address.'],
                ]);
            }

            DB::table('property_technicians')->insert([
                'property_id' => $property->id,
                'technician_id' => $technician->id,
            ]);

            $now = now();

            DB::table('technician_invitations')
                ->where('id', $invitation->id)
                ->update([
                    'accepted_at' => $now,
                    'updated_at' => $now,
                ]);

            return response()->json([
                'message' => 'Invitation accepted. You can now sign in.',
                'email' => $technician->email,
                'property_id' => $property->id,
            ], 201);
        });
    }


    public function revoke(Request $request, int $invitationId): JsonResponse
    {
        return DB::transaction(function () use ($request, $invitationId) {
            $invitation = DB::table('technician_invitations')
                ->where('id', $invitationId)
                ->lockForUpdate()
                ->first();

            abort_if($invitation === null, 404);

            Property::query()
                ->whereKey($invitation->property_id)
                ->where('manager_id', $request->user()->id)
                ->sharedLock()
                ->firstOrFail();

            if ($invitation->revoked_at !== null) {
                return response()->json(['status' => 'revoked']);
            }

            $now = now();

            if (
                $invitation->accepted_at !== null
                || Carbon::parse($invitation->expires_at)->lte($now)
            ) {
                return response()->json([
                    'message' => 'Only pending technician invitations can be revoked.',
                ], 409);
            }

            DB::table('technician_invitations')
                ->where('id', $invitation->id)
                ->update([
                    'revoked_at' => $now,
                    'updated_at' => $now,
                ]);

            return response()->json(['status' => 'revoked']);
        });
    }
}
