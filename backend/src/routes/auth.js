import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

// These rules check whether the email and password entered by the user are valid
const loginSchema = z.object({
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
});

// LOGIN: Allow a user to log in to the system
authRouter.post('/login', async (req, res) => {

    // Check whether the email and password sent by the frontend are valid
    const parsed = loginSchema.safeParse(req.body);

    // If the data is invalid, send an error message back to the frontend
    if (!parsed.success) {
        return res.status(400).json({
            error: 'Invalid login details',
            fields: parsed.error.issues.map(i => ({ field: i.path[0], message: i.message })),
        });
    }

    const { email, password } = parsed.data;

    // Find the user in the database using their email address
    const { rows } = await pool.query(
        'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
        [email.toLowerCase()]
    );

    const user = rows[0];

    // Compare the entered password with the encrypted password stored in the database
    // We use the same error message for an unknown email and an incorrect password
    // so attackers cannot easily find out which email addresses are registered
    const ok = user && (await bcrypt.compare(password, user.password_hash));

    // If the user doesn't exist or the password is incorrect, deny the login
    if (!ok) {
        return res.status(401).json({ error: 'Incorrect email or password' });
    }

    // Create a JWT token containing the user's ID
    // The token will expire after 8 hours
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '8h' });

    // Store the token in a browser cookie
    res.cookie('token', token, {
        httpOnly: true,                                  // Prevents frontend JavaScript from reading the cookie
        sameSite: 'lax',                                 // Helps protect against unwanted requests from other websites
        secure: process.env.NODE_ENV === 'production',   // Sends the cookie only over HTTPS in production
        maxAge: 8 * 60 * 60 * 1000,                       // Cookie expires after 8 hours
    });

    // Send the user's basic details back to the frontend
    res.json({
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
});

// LOGOUT: Log the user out by removing their authentication cookie
authRouter.post('/logout', (req, res) => {

    // Clear the token cookie from the browser
    res.clearCookie('token');

    // Confirm that the logout was successful
    res.json({ ok: true });
});

// CHECK LOGIN: Get the details of the currently logged-in user
authRouter.get('/me', requireAuth, (req, res) => {

    // Return the user details added by the requireAuth middleware
    res.json({ user: req.user });
});