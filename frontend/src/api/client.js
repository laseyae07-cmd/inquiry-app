// Handle all requests sent from the frontend to the backend
// Also handle server errors in one consistent way

// Custom error class for errors received from the backend
export class ApiError extends Error {
    constructor(status, body) {
        // Set the error message received from the backend
        super(body?.error || 'Something went wrong');

        // Store the HTTP status code
        this.status = status;

        // Store the error code, if available
        this.code = body?.code;

        // Store validation errors for individual form fields
        this.fields = body?.fields || [];

        // Keep the complete error response
        this.body = body;
    }
}

// Send a request to the backend
async function request(path, { method = 'GET', body } = {}) {
    let res;

    try {
        // Send the request using fetch()
        res = await fetch(`/api${path}`, {
            method,

            // Set the content type when we are sending data
            headers: body ? { 'Content-Type': 'application/json' } : undefined,

            // Convert the JavaScript data into JSON before sending it
            body: body ? JSON.stringify(body) : undefined,

            // Include the authentication cookie with the request
            credentials: 'include',
        });

    } catch {
        // Handle situations where the backend cannot be reached
        throw new ApiError(0, {
            error: 'Cannot reach the server. Check your connection and try again'
        });
    }

    // Read the response from the backend as JSON
    // If the response is not valid JSON, use null
    const data = await res.json().catch(() => null);

    // If the request failed, create and throw an API error
    if (!res.ok) throw new ApiError(res.status, data);

    // Return the response data if the request was successful
    return data;
}

// Store all API functions in one object
export const api = {

    // Send login details to the backend
    login: (email, password) =>
        request('/auth/login', {
            method: 'POST',
            body: { email, password }
        }),

    // Send a logout request to the backend
    logout: () => request('/auth/logout', { method: 'POST' }),

    // Get the currently logged-in user's details
    me: () => request('/auth/me'),

    // Get inquiries, with optional search and status filters
    listInquiries: ({ q, status } = {}) => {
        const params = new URLSearchParams();

        // Add the search text to the URL if provided
        if (q) params.set('q', q);

        // Add the status filter to the URL if provided
        if (status) params.set('status', status);

        const qs = params.toString();

        // Send the request with the search and filter values
        return request(`/inquiries${qs ? `?${qs}` : ''}`);
    },

    // Get the details of one inquiry using its ID
    getInquiry: id => request(`/inquiries/${id}`),

    // Send new inquiry details to the backend
    createInquiry: data =>
        request('/inquiries', { method: 'POST', body: data }),

    // Update an inquiry's status
    changeStatus: (id, status, version) =>
        request(`/inquiries/${id}/status`, {
            method: 'PATCH',
            body: { status, version }
        }),
};