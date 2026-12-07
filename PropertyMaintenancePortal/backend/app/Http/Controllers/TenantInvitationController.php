<?php

namespace App\Http\Controllers;

use App\Models\TenantInvitation;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use App\Models\Property;
use App\Models\Tenancy;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class TenantInvitationController extends Controller
{


    public function index(Request $request): JsonResponse
    {
        $now = now();

        $invitations = DB::table('tenant_invitations as invitations')
            ->join('units', 'units.id', '=', 'invitations.unit_id')
            ->join('properties', 'properties.id', '=', 'units.property_id')
            ->where('properties.manager_id', $request->user()->id)
            ->orderByDesc('invitations.id')
            ->get([
                'invitations.id',
                'invitations.email',
                'units.unit_number',
                'invitations.created_at',
                'invitations.expires_at',
                'invitations.accepted_at',
                'invitations.revoked_at',
            ])
            ->map(function ($invitation) use ($now) {
                $expiresAt = \Illuminate\Support\Carbon::parse($invitation->expires_at);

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
                    'unit_number' => $invitation->unit_number,
                    'created_at' => \Illuminate\Support\Carbon::parse(
                        $invitation->created_at
                    )->toIso8601String(),
                    'expires_at' => $expiresAt->toIso8601String(),
                    'status' => $status,
                ];
            });

        return response()->json(['data' => $invitations]);
    }


    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'unit_id' => ['required', 'integer', 'min:1'],
            'email' => ['required', 'string', 'email', 'max:255'],
        ]);

        $unit = Unit::query()
            ->whereKey($validated['unit_id'])
            ->whereHas('property', function ($query) use ($request) {
                $query->where('manager_id', $request->user()->id);
            })
            ->firstOrFail();

        $email = Str::lower($validated['email']);

        if (User::query()->whereRaw('LOWER(email) = ?', [$email])->exists()) {
            throw ValidationException::withMessages([
                'email' => ['An account already exists for this email address.'],
            ]);
        }

        $token = bin2hex(random_bytes(32));
        $expiresAt = now()->addHours(48);

        $invitation = new TenantInvitation;
        $invitation->unit_id = $unit->id;
        $invitation->invited_by = $request->user()->id;
        $invitation->email = $email;
        $invitation->token_hash = hash('sha256', $token);
        $invitation->expires_at = $expiresAt;
        $invitation->save();

        return response()->json([
            'id' => $invitation->id,
            'email' => $invitation->email,
            'unit_id' => $unit->id,
            'unit_number' => $unit->unit_number,
            'expires_at' => $expiresAt->toIso8601String(),
            'invitation_path' => "/#tenant-invite={$token}",
        ], 201)->header('Cache-Control', 'no-store');
    }


    public function units(Request $request): JsonResponse
    {
        $units = DB::table('units')
            ->join('properties', 'properties.id', '=', 'units.property_id')
            ->where('properties.manager_id', $request->user()->id)
            ->orderBy('units.unit_number')
            ->orderBy('units.id')
            ->get([
                'units.id',
                'units.unit_number',
            ]);

        return response()->json(['data' => $units]);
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
            $invitation = TenantInvitation::query()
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

            $unit = Unit::findOrFail($invitation->unit_id);

            $managedProperty = Property::query()
                ->whereKey($unit->property_id)
                ->where('manager_id', $invitation->invited_by)
                ->sharedLock()
                ->first();

            if (!$managedProperty) {
                return response()->json([
                    'message' => 'This invitation is no longer valid.',
                ], 422);
            }

            if (User::query()->whereRaw('LOWER(email) = ?', [$invitation->email])->exists()) {
                throw ValidationException::withMessages([
                    'email' => ['An account already exists for this email address.'],
                ]);
            }

            $tenant = new User;
            $tenant->name = $validated['name'];
            $tenant->email = $invitation->email;
            $tenant->password = $passwordHash;

            try {
                $tenant->save();
            } catch (UniqueConstraintViolationException) {
                throw ValidationException::withMessages([
                    'email' => ['An account already exists for this email address.'],
                ]);
            }

            $tenancy = new Tenancy;
            $tenancy->tenant_id = $tenant->id;
            $tenancy->unit_id = $unit->id;
            $tenancy->starts_on = today()->toDateString();
            $tenancy->save();

            $invitation->accepted_at = now();
            $invitation->save();

            return response()->json([
                'message' => 'Invitation accepted. You can now sign in.',
                'email' => $tenant->email,
                'unit_number' => $unit->unit_number,
            ], 201);
        });
    }


    public function revoke(Request $request, int $invitationId): JsonResponse
    {
        return DB::transaction(function () use ($request, $invitationId) {
            $invitation = TenantInvitation::query()
                ->whereKey($invitationId)
                ->lockForUpdate()
                ->firstOrFail();

            $unit = Unit::findOrFail($invitation->unit_id);

            Property::query()
                ->whereKey($unit->property_id)
                ->where('manager_id', $request->user()->id)
                ->sharedLock()
                ->firstOrFail();

            if ($invitation->revoked_at !== null) {
                return response()->json(['status' => 'revoked']);
            }

            if (
                $invitation->accepted_at !== null
                || Carbon::parse($invitation->expires_at)->lte(now())
            ) {
                return response()->json([
                    'message' => 'Only pending invitations can be revoked.',
                ], 409);
            }

            $invitation->revoked_at = now();
            $invitation->save();

            return response()->json(['status' => 'revoked']);
        });
    }

}
