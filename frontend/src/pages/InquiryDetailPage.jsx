import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function InquiryDetailPage() {

  // Get the inquiry ID from the URL
  const { id } = useParams();

  // Store the inquiry details, status history and allowed status changes
  const [data, setData] = useState(null);

  // Track whether the inquiry details are being loaded
  const [loading, setLoading] = useState(true);

  // Store errors that happen while loading the inquiry
  const [loadError, setLoadError] = useState(null);

  // Track whether a status change is being saved
  const [saving, setSaving] = useState(false);

  // Store errors that happen when changing the status
  const [actionError, setActionError] = useState('');

  // Store information messages to display to the user
  const [notice, setNotice] = useState('');

  // Function to get the inquiry details from the backend
  const load = useCallback(async () => {

    // Show the loading state and clear previous loading errors
    setLoading(true);
    setLoadError(null);

    try {
      // Request the inquiry details using its ID
      const result = await api.getInquiry(id);

      // Store the inquiry details and history
      setData(result);

    } catch (err) {
      // Store the error status and message if the request fails
      setLoadError({
        status: err.status,
        message: err.message
      });

    } finally {
      // Stop showing the loading state
      setLoading(false);
    }

  }, [id]);

  // Load the inquiry when the page opens or when the inquiry ID changes
  useEffect(() => {
    load();
  }, [load]);

  // Change the inquiry status
  async function changeStatus(newStatus) {

    // Show that the status change is being processed
    setSaving(true);

    // Clear previous messages
    setActionError('');
    setNotice('');

    try {
      // Send the new status and current version to the backend
      await api.changeStatus(
        id,
        newStatus,
        data.inquiry.version
      );

      // Reload the inquiry to get the latest status and updated history
      setData(await api.getInquiry(id));

    } catch (err) {

      // Check whether someone else changed the inquiry before this update
      if (err.code === 'STALE_VERSION') {

        // Reload the latest inquiry details
        // Keep the existing data if reloading also fails
        try {
          setData(await api.getInquiry(id));
        } catch {
          // Do nothing if the latest inquiry details cannot be loaded
        }

        // Inform the user that the inquiry was changed elsewhere
        setNotice(
          'This inquiry was changed in another tab or by someone else. We have loaded the latest version. Please check it and try again if you still want to make this change.'
        );

      } else {
        // Display other errors, such as invalid status changes
        setActionError(err.message);
      }

    } finally {
      // Stop showing the saving state
      setSaving(false);
    }
  }

  // Show loading placeholders while the inquiry is being loaded
  if (loading && !data) {
    return (
      <div aria-label="Loading inquiry">
        <div className="skeleton" />
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
    );
  }

  // Display an error if the inquiry could not be loaded
  if (loadError) {

    // Check whether the inquiry was not found or the ID was invalid
    const notFound = loadError.status === 404 || loadError.status === 400;

    return (
      <div className="empty">

        <p>
          {notFound
            ? 'This inquiry does not exist, or you do not have access to it.'
            : loadError.message}
        </p>

        {/* Show the appropriate action depending on the error */}
        {notFound
          ? (
            <Link to="/">
              <button>Back to inquiries</button>
            </Link>
          )
          : (
            <button onClick={load}>Try again</button>
          )}
      </div>
    );
  }

  // Get the inquiry details, history and allowed status changes from the response
  const { inquiry, events, allowed_transitions } = data;

  return (
    <div className="card wide">

      {/* Link to return to the inquiry list */}
      <p>
        <Link to="/">← Back to inquiries</Link>
      </p>

      {/* Display the inquiry subject and current status */}
      <h1>{inquiry.subject}</h1>
      <StatusBadge status={inquiry.status} />

      {/* Display the customer's inquiry information */}
      <dl className="detail-grid">
        <dt>Customer</dt>
        <dd>{inquiry.customer_name}</dd>

        <dt>Contact</dt>
        <dd>{inquiry.contact}</dd>

        <dt>Description</dt>
        <dd>{inquiry.description}</dd>

        <dt>Recorded by</dt>
        <dd>
          {inquiry.created_by_name} on{' '}
          {new Date(inquiry.created_at).toLocaleString()}
        </dd>
      </dl>

      {/* Display a notice if the inquiry was changed by someone else */}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      {/* Display an error if changing the status fails */}
      {actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}

      {/* Section for changing the inquiry status */}
      <h2>Change status</h2>

      <div className="actions">

        {/* Display buttons only for status changes allowed by the backend */}
        {allowed_transitions.map(s => (
          <button
            key={s}
            disabled={saving}
            onClick={() => changeStatus(s)}
          >
            {saving ? 'Saving…' : `Mark as ${s}`}
          </button>
        ))}

      </div>

      {/* Display the history of all status changes */}
      <h2>History</h2>

      <ul className="timeline">

        {/* Go through the history records and display each event */}
        {events.map(e => (
          <li key={e.id}>

            {/* Show the previous and new status */}
            {e.from_status
              ? `${e.from_status} → ${e.to_status}`
              : `Created as ${e.to_status}`}

            {' '}by {e.user_name},{' '}

            {/* Display when the status change happened */}
            {new Date(e.created_at).toLocaleString()}
          </li>
        ))}

      </ul>
    </div>
  );
}