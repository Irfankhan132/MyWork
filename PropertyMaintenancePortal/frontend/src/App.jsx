import { useState } from 'react'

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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [isManager, setIsManager] = useState(false)
  const [isTechnician, setIsTechnician] = useState(false)
  const [invitationToken, setInvitationToken] = useState(() =>
    new URLSearchParams(window.location.hash.slice(1)).get('tenant-invite'),
  )
  const [invitationAccepted, setInvitationAccepted] = useState(false)
  const [inviteUnits, setInviteUnits] = useState(null)
  const [invitationLink, setInvitationLink] = useState('')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [invitations, setInvitations] = useState(null)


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

    return run(async () => {
      await postWithCsrf('/api/tenant-invitations/accept', {
        ...fields,
        token: invitationToken,
      })

      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search,
      )
      setInvitationToken(null)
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


  if (invitationToken) {
    return (
      <main>
        <h1>Accept tenant invitation</h1>
        <form onSubmit={acceptInvitation}>
          <div>
            <label htmlFor="invite-name">Full name</label>
            <input id="invite-name" name="name" autoComplete="name" maxLength={255} required />
          </div>

          <div>
            <label htmlFor="invite-password">New password (at least 12 characters)</label>
            <input
              id="invite-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={72}
              required
            />
          </div>

          <div>
            <label htmlFor="invite-confirmation">Confirm password</label>
            <input
              id="invite-confirmation"
              name="password_confirmation"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={72}
              required
            />
          </div>

          <button type="submit" disabled={busy}>
            {busy ? 'Creating account…' : 'Create tenant account'}
          </button>
        </form>

        {error && <p role="alert">{error}</p>}
      </main>
    )
  }




  return (
    <main>
      <h1>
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
        <div>
          <button type="button" disabled={busy} onClick={() => run(loadRequests)}>
            Refresh requests
          </button>
          <button type="button" disabled={busy} onClick={signOut}>
            Sign out
          </button>
        </div>
      ) : (
        <form onSubmit={signIn}>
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

          <button type="submit" disabled={busy}>Sign in</button>
        </form>
      )}

      {signedIn && isManager && (
        <section aria-labelledby="invite-tenant-heading">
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
      )}


      {signedIn && isManager && (
        <section aria-labelledby="invitation-history-heading">
          <h2 id="invitation-history-heading">Invitation history</h2>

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
                      {invitation.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => revokeInvitation(invitation)}
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}


      {signedIn && !isManager && !isTechnician && requests !== null && (
        <form onSubmit={submitRequest}>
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

      {signedIn && requests?.length === 0 && (
        <p>No maintenance requests yet.</p>
      )}

      {signedIn && requests?.length > 0 && (
        <ul>
          {requests.map((request) => (
            <li key={request.id}>
              <h2>{request.title}</h2>
              {(isManager || isTechnician) && <p>Unit: {request.unit_number}</p>}
              <p>{request.description}</p>
              <p>Status: {request.status}</p>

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
    </main>
  )
}