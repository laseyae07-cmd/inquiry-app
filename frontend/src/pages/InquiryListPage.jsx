import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import useDebounce from '../hooks/useDebounce';

// Available inquiry statuses
const STATUSES = ['New', 'In Progress', 'Resolved'];

export default function InquiryListPage() {

  // Store the search text entered by the user
  const [search, setSearch] = useState('');

  // Store the selected status filter
  const [status, setStatus] = useState('');

  // Store the list of inquiries received from the backend
  const [inquiries, setInquiries] = useState([]);

  // Track whether inquiries are currently being loaded
  const [loading, setLoading] = useState(true);

  // Store any error message received from the backend
  const [error, setError] = useState('');

  // Wait until the user stops typing before using the search text
  const debouncedSearch = useDebounce(search);

  // Check whether the user has entered a search or selected a status filter
  const filtering = Boolean(debouncedSearch || status);

  // Function to get inquiries from the backend
  const load = useCallback(async () => {

    // Show the loading state and clear previous errors
    setLoading(true);
    setError('');

    try {
      // Request inquiries using the current search text and status filter
      const data = await api.listInquiries({
        q: debouncedSearch,
        status
      });

      // Store the inquiries received from the backend
      setInquiries(data.inquiries);

    } catch (err) {
      // Display an error if the request fails
      setError(err.message);

    } finally {
      // Stop showing the loading state
      setLoading(false);
    }

  }, [debouncedSearch, status]);

  // Load inquiries when the page opens or when the search/filter values change
  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      {/* Search box, status filter and new inquiry button */}
      <div className="toolbar">

        {/* Search inquiries by customer name, contact or subject */}
        <input
          type="search"
          placeholder="Search name, contact or subject"
          aria-label="Search inquiries"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        {/* Filter inquiries by their current status */}
        <select
          aria-label="Filter by status"
          value={status}
          onChange={e => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>

          {/* Display all available status options */}
          {STATUSES.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        {/* Navigate to the create inquiry page */}
        <Link to="/inquiries/new">
          <button>+ New inquiry</button>
        </Link>
      </div>

      {/* Show loading placeholders while inquiries are being fetched */}
      {loading && (
        <div aria-label="Loading inquiries">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      )}

      {/* Display an error message if loading fails */}
      {!loading && error && (
        <div className="error" role="alert">
          {error}

          {/* Allow the user to try loading the inquiries again */}
          <button className="secondary" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {/* Show a message when there are no inquiries to display */}
      {!loading && !error && inquiries.length === 0 && (
        <div className="empty">

          {/* Check whether the user applied any filters */}
          {filtering ? (
            <>
              <p>No inquiries match your search.</p>

              {/* Remove the search text and status filter */}
              <button
                className="secondary"
                onClick={() => {
                  setSearch('');
                  setStatus('');
                }}
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p>No inquiries yet.</p>

              {/* Allow the user to create the first inquiry */}
              <Link to="/inquiries/new">
                <button>Record your first inquiry</button>
              </Link>
            </>
          )}
        </div>
      )}

      {/* Display the inquiry table when records are available */}
      {!loading && !error && inquiries.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>

          <tbody>
            {/* Go through the inquiry list and create a row for each inquiry */}
            {inquiries.map(i => (
              <tr key={i.id}>

                {/* Open the inquiry details when the subject is clicked */}
                <td>
                  <Link to={`/inquiries/${i.id}`}>
                    {i.subject}
                  </Link>
                </td>

                {/* Display the customer name */}
                <td>{i.customer_name}</td>

                {/* Display the inquiry status */}
                <td>
                  <StatusBadge status={i.status} />
                </td>

                {/* Display the date when the inquiry was created */}
                <td>
                  {new Date(i.created_at).toLocaleDateString()}
                </td>

              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}