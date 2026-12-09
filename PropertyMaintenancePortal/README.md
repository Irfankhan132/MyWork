# Property Maintenance Portal

A full-stack web application for reporting and managing maintenance issues in rental properties. Tenants submit requests, property managers assign them, and technicians record the work. Each request keeps a status history so users can follow its progress.

## What you can do

| Role | Workflow |
| --- | --- |
| Tenant | Accept an invitation for a specific unit, set a password, submit a maintenance request with an optional photo, and track your own requests and repair notes. |
| Manager | Review requests for managed properties, view or download photos, assign eligible technicians, link existing technicians to multiple managed properties, close resolved requests, and manage tenant and technician invitations. |
| Technician | Accept a property invitation, set a password, view assigned requests and their photos, start work, and mark requests resolved with a repair note. |

The request lifecycle is **Submitted → Assigned → In progress → Resolved → Closed**. The history records status changes, who made them, and when. Tenant request lists are scoped to their own tenancies, including when two tenants share a unit.

Managers can invite tenants to a specific unit and technicians to a managed property. They can generate and copy links in React, review both invitation histories, and revoke pending links. Invitations are single-use and expire after 48 hours. The histories show pending, accepted, expired, and revoked states. The app rejects revoked links during signup.

Accepting a technician invitation creates the account and links it to the selected property in one transaction. That link makes the technician eligible for the property's maintenance assignments. In the React manager dashboard, the **Technicians** roster shows each technician–property link. Managers can link a technician already on their roster to another property they manage using the same technician account. The roster refreshes after linking, and the maintenance request’s technician dropdown lists only technicians linked to that request’s property.

## Tech stack and structure

- **Frontend:** React, JavaScript, and Vite in `frontend/`
- **Backend:** PHP and Laravel REST API in `backend/`
- **Database:** PostgreSQL, with schema changes tracked in Laravel migrations
- **Authentication:** Laravel Sanctum session cookies and CSRF protection for the React app. Manager API requests were also exercised in Postman with a bearer token.

The Vite development server proxies API and authentication requests to Laravel. Laravel checks property ownership and request assignment when serving role-specific data. Invitation secrets are stored as hashes, and the history endpoint returns invitation metadata.

## Run locally

Install PHP and Composer, Node.js and npm, and PostgreSQL. Use the PHP and Node versions supported by the project's dependency manifests and lockfiles. Run the following in PowerShell from the repository root.

### 1. Start Laravel

Create an empty PostgreSQL database named `property_maintenance`. Then install the backend dependencies and create your local environment file:

```powershell
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

Set the database connection in `backend/.env`. This example uses the project's local PostgreSQL port of **5433**. Change it if your instance uses another port, and replace the example credentials with your own.

```dotenv
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5433
DB_DATABASE=property_maintenance
DB_USERNAME=your_local_database_user
DB_PASSWORD=your_local_database_password
```

```powershell
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

Laravel serves the API at `http://127.0.0.1:8000`. The demo requires a manager account, a managed property with at least one unit, and access to the manager dashboard. Invite a tenant to the unit and a technician to the property from that dashboard. Use your project's seed data if available, or provision these records in the local development database.

### 2. Start React

Open another terminal at the repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Use `npm install` if the checkout has no npm lockfile. Open `http://localhost:5173`. If you change the backend host or port, update the matching proxy target in `frontend/vite.config.js`.

## Try the workflow

1. **Manager:** Create a tenant invitation for a unit and copy the link.
2. **Tenant:** Open the link in a private browser window, create an account, and submit a request. Optionally attach an image up to 2 MB.
3. **Manager:** Generate a technician invitation for the property. Open the link in a private window, create the technician account, then assign the submitted request to the new technician from the maintenance queue.
4. **Technician:** Open the assigned request, start work, and mark it resolved with a repair note.
5. **Manager:** Close the request. Review its history and confirm the tenant can see the final status.
6. **Manager:** Create a separate test invitation and revoke it from the matching tenant or technician invitation history. Trying to accept that link should return HTTP `422`.

### Try linking an existing technician to a second property

1. Sign in as a manager with two managed properties and a technician linked to the first property.
2. Under **Technicians**, click **Load technicians**, choose the technician and the second property, and click **Link technician to property**. Confirm that the roster shows the technician under both properties.
3. Submit a request as a tenant at the second property. In the manager queue, confirm the technician appears in the assignment dropdown and assign the request.

## API overview

| Method and route | Purpose |
| --- | --- |
| `GET /api/maintenance-requests` | List the tenant's requests |
| `POST /api/maintenance-requests` | Create a request with an optional photo |
| `GET /api/manager/maintenance-requests` | List requests for managed properties |
| `PATCH /api/manager/maintenance-requests/{id}/assignment` | Assign a technician |
| `GET /api/technician/maintenance-requests` | List requests assigned to the signed-in technician |
| `PATCH /api/technician/maintenance-requests/{id}/start` | Start work |
| `PATCH /api/technician/maintenance-requests/{id}/resolve` | Resolve a request with a repair note |
| `PATCH /api/manager/maintenance-requests/{id}/close` | Close a resolved request |
| `GET /api/maintenance-requests/{id}/photo` | View a photo as an authorized user. Add `?download=1` to download it. |
| `GET /api/manager/units` | List the manager's units |
| `GET /api/manager/tenant-invitations` | List invitation history |
| `POST /api/manager/tenant-invitations` | Create a tenant invitation |
| `POST /api/manager/tenant-invitations/{id}/revoke` | Revoke a pending invitation |
| `POST /api/tenant-invitations/accept` | Accept an invitation and create a tenant account |
| `GET /api/manager/properties` | List managed properties for technician invitations and roster linking |
| `GET /api/manager/technicians` | List technician–property links for managed properties |
| `POST /api/manager/properties/{property}/technicians` | Link a technician already on the manager’s roster to another managed property. Accepts `technician_id` and returns `201` for a new link or `200` for an existing link. |
| `GET /api/manager/technician-invitations` | List technician invitation history |
| `POST /api/manager/technician-invitations` | Create a technician invitation for a managed property |
| `POST /api/manager/technician-invitations/{invitationId}/revoke` | Revoke a pending technician invitation |
| `POST /api/technician-invitations/accept` | Create a technician account and link it to the invited property |

## Project status

Manual checks in React and Postman covered tenant and technician onboarding, single-use links, revocation, and the maintenance request lifecycle. A technician invited through React received a request, resolved it with a repair note, and the manager closed it. A revoked technician link was rejected during signup.

Multi-property linking was verified in Postman and in the React manager dashboard. Repeating the link request produced a single roster entry per technician and property. The manager then linked Demo Technician 4 to a second property in React and saw the roster update automatically. A request for unit 2B at that property listed only Demo Technician 3 and Demo Technician 4 as eligible. The manager assigned it to Demo Technician 4, who started and resolved it before the manager closed it. The request history showed all five statuses.

Keep local environment files, credentials, bearer tokens, invitation links, database dumps, and tenant uploads out of Git. Use placeholder values in environment templates and synthetic data in public demos.
