import { useState } from 'react'
import './manager-dashboard.css'
import './sign-in.css'

async function postWithCsrf(path, body, method = 'POST') {
  const csrfResponse = await fetch('/sanctum/csrf-cookie', {
    credentials: 'same-origin',
  })

  if (!csrfResponse.ok) {
    throw new Error('Could not initialize the session.')
  }

  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('XSRF-TOKEN='))

  if (!cookie) {
    throw new Error('The CSRF cookie is missing.')
  }

  const isFormData = body instanceof FormData
  const headers = {
    Accept: 'application/json',
    'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)),
  }

  if (!isFormData) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers,
    body: isFormData ? body : JSON.stringify(body),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.message ?? `Request failed (HTTP ${response.status}).`)
  }
  if (response.headers.get('content-type')?.includes('application/json')) {
    return response.json()
  }
}

export default function App() {
  const [signedIn, setSignedIn] = useState(false)
  const [requests, setRequests] = useState(null)
  const [queueStatus, setQueueStatus] = useState('all')
  const [queueProperty, setQueueProperty] = useState('all')
  const [queueProperties, setQueueProperties] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [isManager, setIsManager] = useState(false)
  const [isTechnician, setIsTechnician] = useState(false)


  const [signupInvitation, setSignupInvitation] = useState(() => {
    const params = new URLSearchParams(window.location.hash.slice(1))
    const technicianToken = params.get('technician-invite')

    if (technicianToken) {
      return { type: 'technician', token: technicianToken }
    }

    const tenantToken = params.get('tenant-invite')
    return tenantToken ? { type: 'tenant', token: tenantToken } : null
  })


  const [invitationAccepted, setInvitationAccepted] = useState(false)
  const [inviteUnits, setInviteUnits] = useState(null)
  const [invitationLink, setInvitationLink] = useState('')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [invitations, setInvitations] = useState(null)
  const [technicianInviteProperties, setTechnicianInviteProperties] = useState(null)
  const [technicianInvitationLink, setTechnicianInvitationLink] = useState('')
  const [technicianInvitations, setTechnicianInvitations] = useState(null)
  const [technicianLinkCopied, setTechnicianLinkCopied] = useState(false)
  const [technicianRoster, setTechnicianRoster] = useState(null)
  const [rosterProperties, setRosterProperties] = useState([])


  async function loadRequests() {
    const options = {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    }

    let response = await fetch('/api/manager/maintenance-requests', options)
    const canManage = response.ok
    let canWork = false

    if (response.status === 403) {
      response = await fetch('/api/technician/maintenance-requests', options)
      canWork = response.ok
    }

    if (response.status === 403) {
      response = await fetch('/api/maintenance-requests', options)
    }

    if (response.status === 401) {
      setSignedIn(false)
      setIsManager(false)
      setIsTechnician(false)
      setRequests(null)
      throw new Error('Please sign in again.')
    }

    if (!response.ok) {
      throw new Error(`Could not load requests (HTTP ${response.status}).`)
    }

    const body = await response.json()
    setIsManager(canManage)
    setIsTechnician(canWork)
    setRequests(body.data)
    if (canManage) {
      const propertiesResponse = await fetch('/api/manager/properties', options)

      if (!propertiesResponse.ok) {
        throw new Error('Could not load properties for the queue filter.')
      }

      const { data: properties } = await propertiesResponse.json()
      setQueueProperties(properties)
      setQueueProperty((selected) =>
        properties.some((property) => String(property.id) === selected)
          ? selected
          : 'all',
      )
    } else {
      setQueueProperties([])
      setQueueProperty('all')
    }
  }

  async function run(action) {
    setBusy(true)
    setError('')

    try {
      await action()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  function signIn(event) {
    event.preventDefault()
    const form = event.currentTarget
    const credentials = Object.fromEntries(new FormData(form))

    return run(async () => {
      await postWithCsrf('/login', credentials)
      form.reset()
      setSignedIn(true)
      await loadRequests()
    })
  }

  function signOut() {
    return run(async () => {
      await postWithCsrf('/logout')
      setInviteUnits(null)
      setInvitationLink('')
      setInviteCopied(false)
      setRequests(null)
      setSignedIn(false)
      setIsManager(false)
      setIsTechnician(false)
      setInvitations(null)
      setTechnicianInviteProperties(null)
      setTechnicianInvitationLink('')
      setTechnicianLinkCopied(false)
      setTechnicianInvitations(null)
    })
  }

  function submitRequest(event) {
    event.preventDefault()
    const form = event.currentTarget
    const report = new FormData(form)

    const photo = report.get('photo')

    if (photo instanceof File && photo.size > 2 * 1024 * 1024) {
      setError('The photo is too large. Choose a photo up to 2 MB.')
      return
    }

    if (!photo?.name) {
      report.delete('photo')
    }

    return run(async () => {
      await postWithCsrf('/api/maintenance-requests', report)
      form.reset()
      await loadRequests()
    })
  }


  function assignTechnician(event, reportId) {
    event.preventDefault()
    const technicianId = Number(new FormData(event.currentTarget).get('technician_id'))

    return run(async () => {
      await postWithCsrf(
        `/api/manager/maintenance-requests/${reportId}/assignment`,
        { technician_id: technicianId },
        'PATCH',
      )
      await loadRequests()
    })
  }

  function startWork(reportId) {
    return run(async () => {
      await postWithCsrf(
        `/api/technician/maintenance-requests/${reportId}/start`,
        {},
        'PATCH',
      )
      await loadRequests()
    })
  }

  function resolveRequest(event, reportId) {
    event.preventDefault()
    const note = new FormData(event.currentTarget).get('resolution_note')

    return run(async () => {
      await postWithCsrf(
        `/api/technician/maintenance-requests/${reportId}/resolve`,
        { resolution_note: note },
        'PATCH',
      )
      await loadRequests()
    })
  }


  function closeRequest(reportId) {
    return run(async () => {
      await postWithCsrf(
        `/api/manager/maintenance-requests/${reportId}/close`,
        {},
        'PATCH',
      )
      await loadRequests()
    })
  }


  function acceptInvitation(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const { type, token } = signupInvitation

    return run(async () => {
      await postWithCsrf(`/api/${type}-invitations/accept`, {
        ...fields,
        token,
      })

      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      )
      setSignupInvitation(null)
      setInvitationAccepted(true)
    })
  }


  function openInviteForm() {
    return run(async () => {
      const response = await fetch('/api/manager/units', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      })

      if (!response.ok) {
        throw new Error(`Could not load units (HTTP ${response.status}).`)
      }

      const { data } = await response.json()
      setInviteUnits(data)
    })
  }


  async function loadInvitations() {
    const response = await fetch('/api/manager/tenant-invitations', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })

    if (!response.ok) {
      throw new Error(`Could not load invitations (HTTP ${response.status}).`)
    }

    const { data } = await response.json()
    setInvitations(data)
  }

  async function loadTechnicianInvitations() {
    const response = await fetch('/api/manager/technician-invitations', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })

    if (!response.ok) {
      throw new Error(
        `Could not load technician invitations (HTTP ${response.status}).`,
      )
    }

    const { data } = await response.json()
    setTechnicianInvitations(data)
  }

  async function loadTechnicianRoster() {
    const options = {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    }

    const [rosterResponse, propertiesResponse] = await Promise.all([
      fetch('/api/manager/technicians', options),
      fetch('/api/manager/properties', options),
    ])

    if (!rosterResponse.ok) {
      throw new Error(`Could not load technicians (HTTP ${rosterResponse.status}).`)
    }

    if (!propertiesResponse.ok) {
      throw new Error(`Could not load properties (HTTP ${propertiesResponse.status}).`)
    }

    const [{ data: technicians }, { data: properties }] = await Promise.all([
      rosterResponse.json(),
      propertiesResponse.json(),
    ])

    const propertyNames = new Map(
      properties.map((property) => [property.id, property.name]),
    )

    setRosterProperties(properties)


    setTechnicianRoster(
      technicians.map((technician) => ({
        ...technician,
        property_name: propertyNames.get(technician.property_id),
      })),
    )
  }

  function linkTechnicianToProperty(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const propertyId = Number(fields.get('property_id'))
    const technicianId = Number(fields.get('technician_id'))

    return run(async () => {
      await postWithCsrf(`/api/manager/properties/${propertyId}/technicians`, {
        technician_id: technicianId,
      })
      await loadTechnicianRoster()
      form.reset()
    })
  }

  function unlinkTechnicianFromProperty(technician) {
    const {
      technician_id: technicianId,
      technician_name: technicianName,
      property_id: propertyId,
      property_name: propertyName,
    } = technician

    const propertyLabel = propertyName
      ? `${propertyName} (#${propertyId})`
      : `Property #${propertyId}`

    if (!window.confirm(`Unlink ${technicianName} from ${propertyLabel}?`)) {
      return
    }

    return run(async () => {
      await postWithCsrf(
        `/api/manager/properties/${propertyId}/technicians/${technicianId}`,
        {},
        'DELETE',
      )

      await Promise.all([loadTechnicianRoster(), loadRequests()])
    })
  }

  function revokeTechnicianInvitation(invitation) {
    const confirmed = window.confirm(
      `Revoke the technician invitation for ${invitation.email} at ${invitation.property_name}?`,
    )

    if (!confirmed) return

    return run(async () => {
      await postWithCsrf(
        `/api/manager/technician-invitations/${invitation.id}/revoke`,
      )
      await loadTechnicianInvitations()
    })
  }

  function createInvitation(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)

    return run(async () => {
      setInvitationLink('')
      setInviteCopied(false)

      const result = await postWithCsrf('/api/manager/tenant-invitations', {
        unit_id: Number(fields.get('unit_id')),
        email: fields.get('email').trim(),
      })

      if (!result?.invitation_path) {
        throw new Error('The server did not return an invitation link.')
      }

      setInvitationLink(new URL(result.invitation_path, window.location.origin).href)
      form.reset()
      setInvitationLink(new URL(result.invitation_path, window.location.origin).href)
      form.reset()
      await loadInvitations()
    })
  }

  function revokeInvitation(invitation) {
    const confirmed = window.confirm(
      `Revoke the invitation for ${invitation.email} (Unit ${invitation.unit_number})?`,
    )

    if (!confirmed) return

    return run(async () => {
      await postWithCsrf(
        `/api/manager/tenant-invitations/${invitation.id}/revoke`,
      )
      await loadInvitations()
    })
  }

  function copyInvitationLink() {
    return run(async () => {
      try {
        await navigator.clipboard.writeText(invitationLink)
        setInviteCopied(true)
      } catch {
        throw new Error('Could not copy automatically. Select and copy the link manually.')
      }
    })
  }


  function openTechnicianInviteForm() {
    return run(async () => {
      const response = await fetch('/api/manager/properties', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      })

      if (!response.ok) {
        throw new Error(`Could not load properties (HTTP ${response.status}).`)
      }

      const { data } = await response.json()
      setTechnicianInviteProperties(data)
    })
  }

  function createTechnicianInvitation(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)

    return run(async () => {
      setTechnicianInvitationLink('')
      setTechnicianLinkCopied(false)

      const result = await postWithCsrf('/api/manager/technician-invitations', {
        property_id: Number(fields.get('property_id')),
        email: fields.get('email').trim(),
      })

      if (!result?.invitation_path) {
        throw new Error('The server did not return a technician invitation link.')
      }

      setTechnicianInvitationLink(
        new URL(result.invitation_path, window.location.origin).href,
      )
      form.reset()
      await loadTechnicianInvitations()
    })
  }

  function copyTechnicianInvitationLink() {
    return run(async () => {
      try {
        await navigator.clipboard.writeText(technicianInvitationLink)
        setTechnicianLinkCopied(true)
      } catch {
        throw new Error('Could not copy automatically. Select and copy the link manually.')
      }
    })
  }

  const visibleRequests = isManager
    ? requests?.filter((request) => {
        const matchesStatus = queueStatus === 'all' || request.status === queueStatus
        const matchesProperty =
          queueProperty === 'all' || String(request.property_id) === queueProperty

        return matchesStatus && matchesProperty
      })
    : requests

  return (
    <main className={signedIn ? 'manager-dashboard' : 'sign-in-page'}>
      {!signedIn && (
        <p className="sign-in-brand">Property Maintenance Portal</p>
      )}
      <h1 className="manager-dashboard-title">
        {signedIn
          ? (isManager
            ? 'Maintenance queue'
            : isTechnician
              ? 'Assigned to me'
              : 'My requests')
          : 'Sign in'}
      </h1>
      {invitationAccepted && !signedIn && (
        <p role="status">Your account is ready. Sign in with your invited email and new password.</p>
      )}

      {signedIn ? (
        <div className="manager-dashboard-actions">
          <button type="button" disabled={busy} onClick={() => run(loadRequests)}>
            Refresh requests
          </button>
          <button type="button" disabled={busy} onClick={signOut}>
            Sign out
          </button>
        </div>
      ) : (
        <form className="sign-in-form" onSubmit={signIn}>
          <div>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
            />
          </div>

          <div>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      )}

      {signedIn && isManager && (
        <nav className="manager-navigation" aria-label="Manager dashboard">
          <a href="#manager-queue">Queue</a>
          <a href="#manager-technicians">Technicians</a>
          <a href="#manager-invitations">Invitations</a>
        </nav>
      )}

      {signedIn && !isManager && !isTechnician && requests !== null && (
        <form className="manager-panel" onSubmit={submitRequest}>
          <h2>New maintenance request</h2>

          <div>
            <label htmlFor="request-title">Title</label>
            <input id="request-title" name="title" maxLength={150} required />
          </div>

          <div>
            <label htmlFor="request-description">Description</label>
            <textarea
              id="request-description"
              name="description"
              maxLength={5000}
              required
            />
          </div>

          <div>
            <label htmlFor="request-photo">Photo (optional, up to 2MB)</label>
            <input id="request-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} />
          </div>

          <button type="submit" disabled={busy}>Submit request</button>
        </form>
      )}

      {busy && <p role="status">Please wait…</p>}
      {error && <p role="alert">{error}</p>}

      {signedIn && (
        <section id={isManager ? 'manager-queue' : undefined} aria-label="Maintenance requests">
          {isManager && (
            <div className="manager-panel">
              <label htmlFor="queue-status">Filter by status</label>{' '}
              <select
                id="queue-status"
                value={queueStatus}
                onChange={(event) => setQueueStatus(event.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="submitted">Submitted</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
              {' '}
              <label htmlFor="queue-property">Filter by property</label>{' '}
              <select
                id="queue-property"
                value={queueProperty}
                onChange={(event) => setQueueProperty(event.target.value)}
              >
                <option value="all">All properties</option>
                {queueProperties.map((property) => (
                  <option key={property.id} value={String(property.id)}>
                    {property.name} (#{property.id})
                  </option>
                ))}
              </select>
            </div>
          )}
          {signedIn && visibleRequests?.length === 0 && (
            <p>
              {requests?.length
              ? 'No requests match this status.'
              : 'No maintenance requests have been submitted yet.'}
            </p>
          )}          

          {signedIn && visibleRequests?.length > 0 && (
            <ul className="request-list">
              {visibleRequests.map((request) => (
                <li className="request-card" key={request.id}>
                  <h2>{request.title}</h2>
                  {(isManager || isTechnician) && <p>Unit: {request.unit_number}</p>}
                  <p>{request.description}</p>
                  <p className="request-status" data-status={request.status}>
                    {request.status.replaceAll('_', ' ')}
                  </p>

                  {isTechnician && request.status === 'assigned' && (
                    <button type="button" disabled={busy} onClick={() => startWork(request.id)}>
                      Start work
                    </button>
                  )}

                  {request.has_photo && (
                    <p>
                      <a
                        href={`/api/maintenance-requests/${request.id}/photo`}
                        target="_blank"
                        rel="noopener"
                      >
                        View photo (opens in a new tab)
                      </a>
                      {' · '}
                      <a href={`/api/maintenance-requests/${request.id}/photo?download=1`}>
                        Download photo
                      </a>
                    </p>
                  )}

                  {request.resolution_note && <p>Repair note: {request.resolution_note}</p>}

                  {isTechnician && request.status === 'in_progress' && (
                    <form onSubmit={(event) => resolveRequest(event, request.id)}>
                      <label htmlFor={`resolution-${request.id}`}>Repair note</label>
                      <textarea
                        id={`resolution-${request.id}`}
                        name="resolution_note"
                        maxLength={2000}
                        required
                      />
                      <button type="submit" disabled={busy}>Mark resolved</button>
                    </form>
                  )}


                  {request.history?.length > 0 && (
                    <details>
                      <summary>Request history ({request.history.length})</summary>
                      <ol>
                        {request.history.map((event) => (
                          <li key={event.id}>
                            <strong>{event.status.replaceAll('_', ' ')}</strong>
                            {' · '}{event.actor_name}
                            {' · '}
                            <time dateTime={event.created_at}>
                              {new Date(event.created_at).toLocaleString()}
                            </time>
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}

                  {isManager && request.status === 'resolved' &&
                    (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => closeRequest(request.id)}
                      >
                        Close request
                      </button>
                    )}

                  {isManager && request.status === 'submitted' && (
                    request.eligible_technicians?.length > 0 ? (
                      <form onSubmit={(event) => assignTechnician(event, request.id)}>
                        <label htmlFor={`technician-${request.id}`}>Technician</label>
                        <select
                          id={`technician-${request.id}`}
                          name="technician_id"
                          defaultValue=""
                          required
                          disabled={busy}
                        >
                          <option value="" disabled>Choose a technician</option>
                          {request.eligible_technicians.map((technician) => (
                            <option key={technician.id} value={technician.id}>
                              {technician.name}
                            </option>
                          ))}
                        </select>
                        <button type="submit" disabled={busy}>Assign technician</button>
                      </form>
                    ) : (
                      <p>No technicians are linked to this property.</p>
                    )
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {signedIn && isManager && (
        <section id="manager-technicians" className="manager-panel" aria-labelledby="technician-roster-heading">
          <h2 id="technician-roster-heading">Technicians</h2>

          <button
            type="button"
            disabled={busy}
            onClick={() => run(loadTechnicianRoster)}
          >
            {technicianRoster === null ? 'Load technicians' : 'Refresh technicians'}
          </button>

          {technicianRoster?.length === 0 && (
            <p>No technicians are linked to your properties yet.</p>
          )}


          {technicianRoster?.length > 0 && rosterProperties.length > 0 && (
            <form onSubmit={linkTechnicianToProperty}>
              <label htmlFor="roster-link-technician">Technician</label>
              <select id="roster-link-technician" name="technician_id" defaultValue="" required>
                <option value="" disabled>Choose a technician</option>
                {Array.from(
                  new Map(technicianRoster.map((row) => [row.technician_id, row.technician_name])),
                  ([id, name]) => <option key={id} value={id}>{name}</option>,
                )}
              </select>

              <label htmlFor="roster-link-property">Property</label>
              <select id="roster-link-property" name="property_id" defaultValue="" required>
                <option value="" disabled>Choose a property</option>
                {rosterProperties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.name} (#{property.id})
                  </option>
                ))}
              </select>

              <button type="submit" disabled={busy}>Link technician to property</button>
            </form>
          )}


          {technicianRoster?.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th scope="col">Technician</th>
                  <th scope="col">Property</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {technicianRoster.map((technician) => (
                  <tr key={`${technician.technician_id}-${technician.property_id}`}>
                    <td>{technician.technician_name}</td>
                    <td>
                      {technician.property_name
                        ? `${technician.property_name} (#${technician.property_id})`
                        : `Property #${technician.property_id}`}
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => unlinkTechnicianFromProperty(technician)}
                      >
                        Unlink
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {signedIn && isManager && (
        <section id="manager-invitations" aria-labelledby="manager-invitations-heading">
          <h2 id="manager-invitations-heading">Invitations</h2>
          <div className="manager-invitation-grid">

            <section className="manager-panel" aria-labelledby="invite-tenant-heading">
              <h2 id="invite-tenant-heading">Invite tenant</h2>

              {inviteUnits === null ? (
                <button type="button" disabled={busy} onClick={openInviteForm}>
                  Invite tenant
                </button>
              ) : inviteUnits.length === 0 ? (
                <p>No units are available for invitations.</p>
              ) : (
                <form onSubmit={createInvitation}>
                  <div>
                    <label htmlFor="invite-unit">Unit</label>
                    <select id="invite-unit" name="unit_id" defaultValue="" required>
                      <option value="" disabled>Choose a unit</option>
                      {inviteUnits.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.unit_number}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="invite-email">Tenant email</label>
                    <input id="invite-email" name="email" type="email" required />
                  </div>

                  <button type="submit" disabled={busy}>Generate invitation link</button>
                </form>
              )}

              {invitationLink && (
                <div>
                  <label htmlFor="invitation-link">Invitation link</label>
                  <input
                    id="invitation-link"
                    type="text"
                    value={invitationLink}
                    readOnly
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <button type="button" disabled={busy} onClick={copyInvitationLink}>
                    Copy link
                  </button>
                  {inviteCopied && <p role="status">Invitation link copied.</p>}
                </div>
              )}
            </section>

            <section className="manager-panel" aria-labelledby="invite-technician-heading">
              <h2 id="invite-technician-heading">Invite technician</h2>

              {technicianInviteProperties === null ? (
                <button type="button" disabled={busy} onClick={openTechnicianInviteForm}>
                  Invite technician
                </button>
              ) : technicianInviteProperties.length === 0 ? (
                <p>You do not manage any properties.</p>
              ) : (
                <form onSubmit={createTechnicianInvitation}>
                  <div>
                    <label htmlFor="technician-invite-property">Property</label>
                    <select id="technician-invite-property" name="property_id" defaultValue="" required>
                      <option value="" disabled>Choose a property</option>
                      {technicianInviteProperties.map((property) => (
                        <option key={property.id} value={property.id}>
                          {property.name} (#{property.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="technician-invite-email">Technician email</label>
                    <input id="technician-invite-email" name="email" type="email" required />
                  </div>

                  <button type="submit" disabled={busy}>Generate technician link</button>
                </form>
              )}

              {technicianInvitationLink && (
                <div>
                  <label htmlFor="technician-invitation-link">Technician invitation link</label>
                  <input
                    id="technician-invitation-link"
                    value={technicianInvitationLink}
                    readOnly
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <button type="button" disabled={busy} onClick={copyTechnicianInvitationLink}>
                    Copy link
                  </button>
                  {technicianLinkCopied && <p role="status">Technician invitation link copied.</p>}
                </div>
              )}
            </section>

            <section className="manager-panel" aria-labelledby="invitation-history-heading">
              <h2 id="invitation-history-heading">Tenant invitation history</h2>

              <button
                type="button"
                disabled={busy}
                onClick={() => run(loadInvitations)}
              >
                {invitations === null ? 'Load invitations' : 'Refresh invitations'}
              </button>

              {invitations?.length === 0 && <p>No invitations yet.</p>}

              {invitations?.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Tenant email</th>
                      <th scope="col">Unit</th>
                      <th scope="col">Status</th>
                      <th scope="col">Expires</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invitations.map((invitation) => (
                      <tr key={invitation.id}>
                        <td>{invitation.email}</td>
                        <td>{invitation.unit_number}</td>
                        <td>{invitation.status}</td>
                        <td>{new Date(invitation.expires_at).toLocaleString()}</td>
                        <td>
                          {invitation.status === 'pending' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => revokeInvitation(invitation)}
                            >
                              Revoke
                            </button>
                          ) : (
                            <span aria-label="No available actions">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="manager-panel" aria-labelledby="technician-invitation-history-heading">
              <h2 id="technician-invitation-history-heading">Technician invitation history</h2>

              <button
                type="button"
                disabled={busy}
                onClick={() => run(loadTechnicianInvitations)}
              >
                {technicianInvitations === null
                  ? 'Load technician invitations'
                  : 'Refresh technician invitations'}
              </button>

              {technicianInvitations?.length === 0 && (
                <p>No technician invitations yet.</p>
              )}

              {technicianInvitations?.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Technician email</th>
                      <th scope="col">Property</th>
                      <th scope="col">Status</th>
                      <th scope="col">Expires</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {technicianInvitations.map((invitation) => (
                      <tr key={invitation.id}>
                        <td>{invitation.email}</td>
                        <td>{invitation.property_name} (#{invitation.property_id})</td>
                        <td>{invitation.status}</td>
                        <td>{new Date(invitation.expires_at).toLocaleString()}</td>
                        <td>
                          {invitation.status === 'pending' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => revokeTechnicianInvitation(invitation)}
                            >
                              Revoke
                            </button>
                          ) : (
                            <span aria-label="No available actions">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </section>
      )}
    </main>
  )
}