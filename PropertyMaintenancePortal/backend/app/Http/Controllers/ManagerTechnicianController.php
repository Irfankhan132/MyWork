<?php

namespace App\Http\Controllers;

use App\Models\Property;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ManagerTechnicianController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $managerId = $request->user()->id;

        $managesProperties = Property::query()
            ->where('manager_id', $managerId)
            ->exists();

        if (!$managesProperties) {
            return response()->json([
                'message' => 'You do not manage any properties.',
            ], 403);
        }

        $technicians = DB::table('property_technicians as pt')
            ->join('properties', 'properties.id', '=', 'pt.property_id')
            ->join('users', 'users.id', '=', 'pt.technician_id')
            ->where('properties.manager_id', $managerId)
            ->orderBy('properties.id')
            ->orderBy('users.name')
            ->orderBy('users.id')
            ->get([
                'pt.property_id',
                'users.id as technician_id',
                'users.name as technician_name',
            ]);

        return response()->json(['data' => $technicians]);
    }


    public function properties(Request $request): JsonResponse
    {
        $properties = Property::query()
            ->where('manager_id', $request->user()->id)
            ->orderBy('name')
            ->orderBy('id')
            ->get(['id', 'name']);

        return response()->json(['data' => $properties]);
    }

    public function store(Request $request, int $property): JsonResponse
    {
        $managerId = $request->user()->id;

        $targetIsManaged = DB::table('properties')
            ->where('id', $property)
            ->where('manager_id', $managerId)
            ->exists();

        abort_unless($targetIsManaged, 404, 'Property not found.');

        $validated = $request->validate([
            'technician_id' => ['required', 'integer', 'min:1'],
        ]);

        $technicianId = (int) $validated['technician_id'];

        $onManagerRoster = DB::table('property_technicians')
            ->join('properties', 'properties.id', '=', 'property_technicians.property_id')
            ->where('properties.manager_id', $managerId)
            ->where('property_technicians.technician_id', $technicianId)
            ->exists();

        abort_unless($onManagerRoster, 404, 'Technician not found on your roster.');

        $inserted = DB::table('property_technicians')->insertOrIgnore([
            'property_id' => $property,
            'technician_id' => $technicianId,
        ]);

        return response()->json([
            'property_id' => $property,
            'technician_id' => $technicianId,
        ], $inserted ? 201 : 200);
    }

    public function destroy(Request $request, int $property, int $technician)
    {
        return DB::transaction(function () use ($request, $property, $technician) {
            $managedProperty = DB::table('properties')
                ->where('id', $property)
                ->where('manager_id', $request->user()->id)
                ->lockForUpdate()
                ->first();

            abort_unless($managedProperty, 404, 'Property not found.');

            $hasActiveRequests = DB::table('maintenance_requests as reports')
                ->join('tenancies', 'tenancies.id', '=', 'reports.tenancy_id')
                ->join('units', 'units.id', '=', 'tenancies.unit_id')
                ->where('units.property_id', $property)
                ->where('reports.technician_id', $technician)
                ->whereIn('reports.status', ['assigned', 'in_progress'])
                ->exists();

            if ($hasActiveRequests) {
                return response()->json([
                    'message' => 'This technician has assigned or in-progress requests at this property. Resolve those requests before unlinking.',
                ], 409);
            }

            DB::table('property_technicians')
                ->where('property_id', $property)
                ->where('technician_id', $technician)
                ->delete();

            return response()->noContent();
        });
    }
}
