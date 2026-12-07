<?php

namespace App\Http\Controllers;

use App\Models\MaintenanceRequest;
use App\Models\Tenancy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Models\Property;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class MaintenanceRequestController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:5000'],
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $today = today()->toDateString();

        $tenancies = Tenancy::query()
            ->where('tenant_id', $request->user()->id)
            ->where('starts_on', '<=', $today)
            ->where(function ($query) use ($today) {
                $query->whereNull('ends_on')
                    ->orWhere('ends_on', '>=', $today);
            })
            ->limit(2)
            ->get();

        if ($tenancies->isEmpty()) {
            return response()->json(['message' => 'You need an active tenancy to submit a request.'], 403);
        }

        if ($tenancies->count() > 1) {
            return response()->json(['message' => 'More than one active tenancy was found. Contact your property manager.'], 409);
        }

        $report = new MaintenanceRequest;
        $report->tenancy_id = $tenancies->first()->id;
        $report->title = $validated['title'];
        $report->description = $validated['description'];
        $report->status = 'submitted';
        $photoPath = null;

        if ($request->hasFile('photo')) {
            $photoPath = $request->file('photo')->store('maintenance-photos', 'local');

            if ($photoPath === false) {
                return response()->json(['message' => 'The photo could not be saved.'], 500);
            }

            $report->photo_path = $photoPath;
        }

        try {
            DB::transaction(function () use ($report, $request) {
                $report->save();
                $this->recordStatusChange($report, $request->user()->id, null);
            });
        } catch (\Throwable $error) {
            if ($photoPath !== null) {
                Storage::disk('local')->delete($photoPath);
            }

            throw $error;
        }

        return response()->json($report, 201);
    }

    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->id;

        $tenancyIds = Tenancy::query()
            ->where('tenant_id', $tenantId)
            ->select('id');

        $reports = MaintenanceRequest::query()
            ->whereIn('tenancy_id', $tenancyIds)
            ->orderByDesc('id')
            ->paginate(15);

        $this->attachHistory($reports);
        return response()->json($reports);
    }

    public function managerIndex(Request $request): JsonResponse
    {
        $properties = Property::query()
            ->where('manager_id', $request->user()->id);

        if (!$properties->exists()) {
            return response()->json(['message' => 'You do not manage any properties.'], 403);
        }

        $reports = MaintenanceRequest::query()
            ->join('tenancies', 'tenancies.id', '=', 'maintenance_requests.tenancy_id')
            ->join('units', 'units.id', '=', 'tenancies.unit_id')
            ->whereIn('units.property_id', $properties->select('id'))
            ->select('maintenance_requests.*', 'units.unit_number', 'units.property_id')
            ->orderByDesc('maintenance_requests.id')
            ->paginate(15);

            $propertyIds = $reports->getCollection()->pluck('property_id')->unique();

            $techniciansByProperty = DB::table('property_technicians as pt')
                ->join('users', 'users.id', '=', 'pt.technician_id')
                ->whereIn('pt.property_id', $propertyIds)
                ->select('pt.property_id', 'users.id', 'users.name')
                ->orderBy('users.name')
                ->get()
                ->groupBy('property_id');

            $reports->getCollection()->each(function ($report) use ($techniciansByProperty) {
                $report->eligible_technicians = $techniciansByProperty
                    ->get($report->property_id, collect())
                    ->map(fn ($technician) => [
                        'id' => $technician->id,
                        'name' => $technician->name,
                    ])
                    ->values();
            });

        $this->attachHistory($reports);
        return response()->json($reports);
    }

    public function assign(Request $request, MaintenanceRequest $report): JsonResponse
    {
        $validated = $request->validate([
            'technician_id' => ['required', 'integer', 'min:1'],
        ]);

        return DB::transaction(function () use ($request, $report, $validated) {
            $report = MaintenanceRequest::query()
                ->lockForUpdate()
                ->findOrFail($report->id);

            $propertyId = DB::table('tenancies')
                ->join('units', 'units.id', '=', 'tenancies.unit_id')
                ->where('tenancies.id', $report->tenancy_id)
                ->value('units.property_id');

            $managedProperty = Property::query()
                ->whereKey($propertyId)
                ->where('manager_id', $request->user()->id)
                ->lockForUpdate()
                ->first();

            if (!$managedProperty) {
                return response()->json(['message' => 'You do not manage this property.'], 403);
            }

            $technicianId = (int) $validated['technician_id'];

            if ($report->status === 'assigned' && (int) $report->technician_id === $technicianId) {
                return response()->json($report);
            }

            if ($report->status !== 'submitted') {
                return response()->json(['message' => 'Only submitted requests can be assigned.'], 409);
            }

            $eligibleTechnician = DB::table('property_technicians')
                ->where('property_id', $propertyId)
                ->where('technician_id', $technicianId)
                ->sharedLock()
                ->first();

            if (!$eligibleTechnician) {
                return response()->json(['message' => 'This technician is not linked to the property.'], 422);
            }

            $report->technician_id = $technicianId;
            $report->status = 'assigned';
            $report->save();

            $this->recordStatusChange($report, $request->user()->id, 'submitted');

            return response()->json($report);
        });
    }


    public function technicianIndex(Request $request): JsonResponse
    {
        $technicianId = $request->user()->id;

        $properties = DB::table('property_technicians')
            ->where('technician_id', $technicianId);

        if (!$properties->exists()) {
            return response()->json(['message' => 'You are not linked to any properties.'], 403);
        }

        $reports = MaintenanceRequest::query()
            ->join('tenancies', 'tenancies.id', '=', 'maintenance_requests.tenancy_id')
            ->join('units', 'units.id', '=', 'tenancies.unit_id')
            ->where('maintenance_requests.technician_id', $technicianId)
            ->whereIn('units.property_id', $properties->select('property_id'))
            ->select('maintenance_requests.*', 'units.unit_number')
            ->orderByDesc('maintenance_requests.id')
            ->paginate(15);

        $this->attachHistory($reports);
        return response()->json($reports);
    }


    public function startWork(Request $request, MaintenanceRequest $report): JsonResponse
    {
        return DB::transaction(function () use ($request, $report) {
            $report = MaintenanceRequest::query()
                ->lockForUpdate()
                ->findOrFail($report->id);

            $technicianId = $request->user()->id;

            if ((int) $report->technician_id !== (int) $technicianId) {
                return response()->json(['message' => 'This request is not assigned to you.'], 403);
            }

            $propertyId = DB::table('tenancies')
                ->join('units', 'units.id', '=', 'tenancies.unit_id')
                ->where('tenancies.id', $report->tenancy_id)
                ->value('units.property_id');

            $technicianLink = DB::table('property_technicians')
                ->where('property_id', $propertyId)
                ->where('technician_id', $technicianId)
                ->sharedLock()
                ->first();

            if (!$technicianLink) {
                return response()->json(['message' => 'You are no longer linked to this property.'], 403);
            }

            if ($report->status === 'in_progress') {
                return response()->json($report);
            }

            if ($report->status !== 'assigned') {
                return response()->json(['message' => 'Only assigned requests can be started.'], 409);
            }

            $report->status = 'in_progress';
            $report->save();

            $this->recordStatusChange($report, $request->user()->id, 'assigned');

            return response()->json($report);
        });
    }


    public function resolve(Request $request, MaintenanceRequest $report): JsonResponse
    {
        $validated = $request->validate([
            'resolution_note' => ['required', 'string', 'max:2000'],
        ]);

        return DB::transaction(function () use ($request, $report, $validated) {
            $report = MaintenanceRequest::query()
                ->lockForUpdate()
                ->findOrFail($report->id);

            $technicianId = $request->user()->id;

            if ((int) $report->technician_id !== (int) $technicianId) {
                return response()->json(['message' => 'This request is not assigned to you.'], 403);
            }

            $propertyId = DB::table('tenancies')
                ->join('units', 'units.id', '=', 'tenancies.unit_id')
                ->where('tenancies.id', $report->tenancy_id)
                ->value('units.property_id');

            $technicianLink = DB::table('property_technicians')
                ->where('property_id', $propertyId)
                ->where('technician_id', $technicianId)
                ->sharedLock()
                ->first();

            if (!$technicianLink) {
                return response()->json(['message' => 'You are no longer linked to this property.'], 403);
            }

            if ($report->status === 'resolved' && $report->resolution_note === $validated['resolution_note']) {
                return response()->json($report);
            }

            if ($report->status !== 'in_progress') {
                return response()->json(['message' => 'Only work in progress can be resolved.'], 409);
            }

            $report->status = 'resolved';
            $report->resolution_note = $validated['resolution_note'];
            $report->save();

            $this->recordStatusChange($report, $request->user()->id, 'in_progress');

            return response()->json($report);
        });
    }

    public function photo(
        Request $request,
        MaintenanceRequest $report,
    ): \Symfony\Component\HttpFoundation\StreamedResponse {
        $userId = $request->user()->id;

        $canView = DB::table('maintenance_requests as reports')
            ->join('tenancies', 'tenancies.id', '=', 'reports.tenancy_id')
            ->join('units', 'units.id', '=', 'tenancies.unit_id')
            ->join('properties', 'properties.id', '=', 'units.property_id')
            ->where('reports.id', $report->id)
            ->where(function ($query) use ($userId) {
                $query->where('tenancies.tenant_id', $userId)
                    ->orWhere('properties.manager_id', $userId)
                    ->orWhere(function ($query) use ($userId) {
                        $query->where('reports.technician_id', $userId)
                            ->whereExists(function ($query) use ($userId) {
                                $query->select('property_technicians.property_id')
                                    ->from('property_technicians')
                                    ->whereColumn('property_technicians.property_id', 'properties.id')
                                    ->where('property_technicians.technician_id', $userId);
                            });
                    });
            })
            ->exists();

        abort_unless($canView, 404);

        $disk = Storage::disk('local');
        $path = $report->photo_path;

        abort_unless($path && $disk->exists($path), 404);

        $extension = pathinfo($path, PATHINFO_EXTENSION);
        $filename = "maintenance-request-{$report->id}.{$extension}";
        $headers = [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ];

        if ($request->boolean('download')) {
            return $disk->download($path, $filename, $headers);
        }

        return $disk->response($path, $filename, $headers);
    }

    public function close(Request $request, MaintenanceRequest $report): JsonResponse
    {
        return DB::transaction(function () use ($request, $report) {
            $report = MaintenanceRequest::query()
                ->lockForUpdate()
                ->findOrFail($report->id);

            $propertyId = DB::table('tenancies')
                ->join('units', 'units.id', '=', 'tenancies.unit_id')
                ->where('tenancies.id', $report->tenancy_id)
                ->value('units.property_id');

            $managedProperty = Property::query()
                ->whereKey($propertyId)
                ->where('manager_id', $request->user()->id)
                ->sharedLock()
                ->first();

            if (!$managedProperty) {
                return response()->json(['message' => 'You do not manage this property.'], 403);
            }

            if ($report->status === 'closed') {
                return response()->json($report);
            }

            if ($report->status !== 'resolved') {
                return response()->json(['message' => 'Only resolved requests can be closed.'], 409);
            }

            $report->status = 'closed';
            $report->save();

            $this->recordStatusChange($report, $request->user()->id, 'resolved');

            return response()->json($report);
        });
    }


    private function recordStatusChange(
        MaintenanceRequest $report,
        int $actorId,
        ?string $previousStatus,
    ): void {
        DB::table('maintenance_request_events')->insert([
            'maintenance_request_id' => $report->id,
            'actor_id' => $actorId,
            'from_status' => $previousStatus,
            'to_status' => $report->status,
        ]);
    }



    private function attachHistory(\Illuminate\Pagination\LengthAwarePaginator $reports): void
    {
        $items = $reports->getCollection();

        $eventsByReport = DB::table('maintenance_request_events as events')
            ->join('users as actors', 'actors.id', '=', 'events.actor_id')
            ->whereIn('events.maintenance_request_id', $items->pluck('id'))
            ->orderBy('events.id')
            ->get([
                'events.id',
                'events.maintenance_request_id',
                'events.to_status',
                'events.created_at',
                'actors.name as actor_name',
            ])
            ->groupBy('maintenance_request_id');

        foreach ($items as $report) {
            $report->has_photo = $report->photo_path !== null;
            $report->history = $eventsByReport->get($report->id, collect())
                ->map(fn ($event) => [
                    'id' => $event->id,
                    'status' => $event->to_status,
                    'actor_name' => $event->actor_name,
                    'created_at' => \Illuminate\Support\Carbon::parse($event->created_at)->toIso8601String(),
                ])
                ->values();
        }
    }


}
