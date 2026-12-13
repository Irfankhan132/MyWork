<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\MaintenanceRequestController;
use App\Http\Controllers\TenantInvitationController;
use App\Http\Controllers\ManagerTechnicianController;
use App\Http\Controllers\TechnicianInvitationController;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/health', function () {
    return response()->json(['status' => 'ok']);
});
Route::post('/maintenance-requests', [MaintenanceRequestController::class, 'store'])
    ->middleware('auth:sanctum');

Route::get('/maintenance-requests', [MaintenanceRequestController::class, 'index'])
    ->middleware('auth:sanctum');

Route::get('/manager/maintenance-requests', [MaintenanceRequestController::class, 'managerIndex'])
    ->middleware('auth:sanctum');

Route::patch('/manager/maintenance-requests/{report}/assignment',
[
    MaintenanceRequestController::class, 'assign',
])->middleware('auth:sanctum');

Route::get('/technician/maintenance-requests', [
    MaintenanceRequestController::class, 'technicianIndex',
])->middleware('auth:sanctum');

Route::patch('/technician/maintenance-requests/{report}/start', [
    MaintenanceRequestController::class, 'startWork',
])->middleware('auth:sanctum');

Route::patch('/technician/maintenance-requests/{report}/resolve', [
    MaintenanceRequestController::class, 'resolve',
])->middleware('auth:sanctum');

Route::patch('/manager/maintenance-requests/{report}/close', [
    MaintenanceRequestController::class, 'close',
])->middleware('auth:sanctum');

Route::get('/maintenance-requests/{report}/photo', [
    MaintenanceRequestController::class, 'photo',
])->middleware('auth:sanctum');

Route::post('/manager/tenant-invitations', [TenantInvitationController::class, 'store'])
    ->middleware('auth:sanctum');

Route::get('/manager/units', [TenantInvitationController::class, 'units'])
    ->middleware('auth:sanctum');

Route::get('/manager/technicians', [ManagerTechnicianController::class, 'index'])
    ->middleware('auth:sanctum');

Route::post('/manager/properties/{property}/technicians', [
    ManagerTechnicianController::class, 'store',
])->whereNumber('property')
    ->middleware('auth:sanctum');

Route::delete('/manager/properties/{property}/technicians/{technician}', [
    ManagerTechnicianController::class, 'destroy',
])->whereNumber('property')
    ->whereNumber('technician')
    ->middleware('auth:sanctum');


Route::get('/manager/properties', [ManagerTechnicianController::class, 'properties'])
    ->middleware('auth:sanctum');

Route::post('/tenant-invitations/accept', [TenantInvitationController::class, 'accept',])
    ->middleware('throttle:10,1');

Route::get('/manager/tenant-invitations', [TenantInvitationController::class, 'index'])
    ->middleware('auth:sanctum');

Route::post(
    '/manager/technician-invitations',
    [TechnicianInvitationController::class, 'store']
)->middleware('auth:sanctum');

Route::post('/technician-invitations/accept', [
    TechnicianInvitationController::class, 'accept',
])->middleware('throttle:10,1');

Route::get(
    '/manager/technician-invitations',
    [TechnicianInvitationController::class, 'index']
)->middleware('auth:sanctum');

Route::post(
    '/manager/technician-invitations/{invitationId}/revoke',
    [TechnicianInvitationController::class, 'revoke'])
    ->whereNumber('invitationId')
    ->middleware('auth:sanctum');

Route::post('/manager/tenant-invitations/{invitationId}/revoke', [TenantInvitationController::class, 'revoke'])
    ->whereNumber('invitationId')
    ->middleware('auth:sanctum');


