import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';

// Middleware to check whether the user is logged in
export async function requireAuth(req, res, next) {

    // Get the authentication token from the browser cookie
    const token = req.cookies.token;

    // If there is no token, the user is not logged in
    if (!token) {
        return res.status(401).json({ error: 'Please sign in to continue' });
    }

    let payload;

    try {
        // Verify the token using our secret key
        // This also checks whether the token has expired
        payload = jwt.verify(token, process.env.JWT_SECRET);

    } catch {
        // If the token is invalid or expired, ask the user to sign in again
        return res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again' });
    }

    // Find the user in the database using the ID stored inside the token
    // This also makes sure the user still exists in the system
    const { rows } = await pool.query(
        'SELECT id, name, email, role FROM users WHERE id = $1',
        [payload.sub]
    );

    // If the user no longer exists, don't allow access
    if (rows.length === 0) {
        return res.status(401).json({ error: 'Your session is invalid. Please sign in again' });
    }

    // Store the user's details in req.user
    // Other routes can now use these details to identify the logged-in user
    req.user = rows[0];

    // Continue to the next middleware or route
    next();
}