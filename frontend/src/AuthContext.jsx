import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api/client';

// Create a context to share user login information across the application
const AuthContext = createContext(null);

export function AuthProvider({ children }) {

  // Store the currently logged-in user's details
  // Initially, there is no logged-in user
  const [user, setUser] = useState(null);

  // Store whether the app is still checking the user's login status
  const [loading, setLoading] = useState(true);

  // Check whether the user is already logged in when the application loads
  useEffect(() => {
    // Ask the backend for the current user's details
    // The browser cookie is used to identify the user
    api.me()
      .then(data => setUser(data.user)) // If successful, save the user details
      .catch(() => setUser(null))       // If unsuccessful, treat the user as signed out
      .finally(() => setLoading(false)); // Finish loading after the check
  }, []);

  // Handle user login
  async function login(email, password) {
    // Send the email and password to the backend
    const data = await api.login(email, password);

    // Save the logged-in user's details in the application
    setUser(data.user);
  }

  // Handle user logout
  async function logout() {
    // Ask the backend to clear the login cookie
    // Ignore errors from this request so the frontend can still clear its user state
    await api.logout().catch(() => {});

    // Remove the user's details from the application
    setUser(null);
  }

  // Share the user details, loading status, login and logout functions
  // with all components inside AuthProvider
  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook that allows components to access the authentication information
export function useAuth() {
  return useContext(AuthContext);
}