import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function LoginPage() {

  // Get the login function from AuthContext
  const { login } = useAuth();

  // Used to redirect the user to another page
  const navigate = useNavigate();

  // Store the email entered by the user
  const [email, setEmail] = useState('');

  // Store the password entered by the user
  const [password, setPassword] = useState('');

  // Store any error messages that need to be displayed
  const [error, setError] = useState('');

  // Track whether the login form is currently being submitted
  const [submitting, setSubmitting] = useState(false);

  // Handle the login form submission
  async function handleSubmit(e) {

    // Prevent the browser from refreshing the page when the form is submitted
    e.preventDefault();

    // Clear any previous error message
    setError('');

    // Check whether the email or password is empty
    // This gives quick feedback before sending the request to the backend
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }

    // Show that the login request is being processed
    setSubmitting(true);

    try {
      // Send the email and password to the backend through AuthContext
      await login(email.trim(), password);

      // If login is successful, redirect the user to the home page
      navigate('/');

    } catch (err) {
      // If login fails, display the error message
      setError(err.message);

    } finally {
      // Stop showing the loading state whether login succeeds or fails
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">

      {/* Login form */}
      <form className="card" onSubmit={handleSubmit} noValidate>

        <h1>Inquiry Manager</h1>
        <p className="muted">Sign in to continue</p>

        {/* Email input field */}
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          autoComplete="username"
        />

        {/* Password input field */}
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete="current-password"
        />

        {/* Display an error message if login fails */}
        {error && <p className="error" role="alert">{error}</p>}

        {/* Disable the button while the login request is processing */}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>

      </form>
    </main>
  );
}