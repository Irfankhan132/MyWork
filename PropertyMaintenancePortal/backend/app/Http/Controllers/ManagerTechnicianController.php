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
}
