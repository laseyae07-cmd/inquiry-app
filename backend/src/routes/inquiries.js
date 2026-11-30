import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { canSeeAll, canAccess } from '../services/access.js';
import { canTransition, ALLOWED_TRANSITIONS } from '../services/statusRules.js';

export const inquiriesRouter = Router();

// Users must be logged in before they can access any route in this file
inquiriesRouter.use(requireAuth);

const STATUSES = ['New', 'In Progress', 'Resolved'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// These rules check whether the inquiry details entered by the user are valid
const createSchema = z.object({
    customer_name: z.string().trim().min(1, 'Customer name is required').max(100, 'Keep the name under 100 characters'),
    contact: z.string().trim().min(1, 'A way to contact the customer is required').max(200, 'Keep the contact under 200 characters'),
    subject: z.string().trim().min(1, 'Subject is required').max(150, 'Keep the subject under 150 characters'),
    description: z.string().trim().min(1, 'Description is required').max(2000, 'Keep the description under 2000 characters'),
});

// Sends validation errors back to the frontend
// Each error includes the field name and a message explaining what needs to be fixed
function validationError(res, error) {
    return res.status(400).json({
        error: 'Please fix the highlighted fields',
        fields: error.issues.map(i => ({ field: i.path[0], message: i.message })),
    });
}

// CREATE: Add a new customer inquiry
inquiriesRouter.post('/', async (req, res) => {
    // Check whether the data sent by the frontend follows our validation rules
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error);

    const { customer_name, contact, subject, description } = parsed.data;

    const client = await pool.connect();

    try {
        // Start a database transaction.
        // This allows us to save all related data together or undo the changes if something fails.
        await client.query('BEGIN');

        // Check whether this user has already submitted the same inquiry within the last 5 minutes
        const dup = await client.query(
            `SELECT id FROM inquiries
       WHERE created_by = $1 AND lower(contact) = lower($2) AND lower(subject) = lower($3)
         AND created_at > now() - interval '5 minutes'
       LIMIT 1`,
            [req.user.id, contact, subject]
        );

        // If a matching inquiry exists, stop the submission and return a duplicate warning
        if (dup.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                error: 'This looks like a duplicate of an inquiry you just submitted',
                existing_id: dup.rows[0].id,
            });
        }

        // Save the new inquiry in the database
        // RETURNING * gives us the newly created inquiry details
        const { rows } = await client.query(
            `INSERT INTO inquiries (customer_name, contact, subject, description, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [customer_name, contact, subject, description, req.user.id]
        );

        const inquiry = rows[0];

        // Add the first entry to the inquiry history.
        // This records that the inquiry was created with the status "New"
        await client.query(
            `INSERT INTO inquiry_events (inquiry_id, user_id, from_status, to_status)
       VALUES ($1, $2, NULL, 'New')`,
            [inquiry.id, req.user.id]
        );

        // Both database operations were successful, so save the changes
        await client.query('COMMIT');

        res.status(201).json({ inquiry });

    } catch (err) {
        // Something went wrong, so undo the database changes
        await client.query('ROLLBACK');
        throw err;

    } finally {
        // Release the database connection so it can be used by another request
        client.release();
    }
});

// READ: Get the list of inquiries
// Users can filter by status or search using ?status=New and ?q=searchText
inquiriesRouter.get('/', async (req, res) => {
    const { status, q } = req.query;

    // Make sure the requested status is one of the allowed statuses
    if (status !== undefined && !STATUSES.includes(status)) {
        return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}` });
    }

    // Prepare the search text for the database query
    // Special search characters like % and _ are escaped so they are treated as normal characters
    const search = typeof q === 'string' && q.trim()
        ? `%${q.trim().replace(/[\\%_]/g, '\\$&')}%`
        : null;

    // Get inquiries from the database
    const { rows } = await pool.query(
        `SELECT i.id, i.customer_name, i.contact, i.subject, i.status, i.version,
            i.created_at, i.updated_at, u.name AS created_by_name
     FROM inquiries i
     JOIN users u ON u.id = i.created_by
     WHERE ($1::boolean OR i.created_by = $2)
       AND ($3::text IS NULL OR i.status = $3)
       AND ($4::text IS NULL OR i.customer_name ILIKE $4 OR i.subject ILIKE $4 OR i.contact ILIKE $4)
     ORDER BY i.created_at DESC
     LIMIT 100`,
        [canSeeAll(req.user), req.user.id, status ?? null, search]
    );

    // Send the inquiry list back to the frontend
    res.json({ inquiries: rows });
});

// READ: Get the details of one inquiry, including its status history
inquiriesRouter.get('/:id', async (req, res) => {
    const { id } = req.params;

    // Check whether the provided ID has the correct UUID format
    if (!UUID_RE.test(id)) {
        return res.status(400).json({ error: 'That is not a valid inquiry ID' });
    }

    // Find the inquiry and the name of the user who created it
    const { rows } = await pool.query(
        `SELECT i.*, u.name AS created_by_name
     FROM inquiries i JOIN users u ON u.id = i.created_by
     WHERE i.id = $1`,
        [id]
    );

    const inquiry = rows[0];

    // Check whether the inquiry exists and whether the current user is allowed to access it
    // Return the same error in both cases so users cannot discover inquiries they don't have permission to view
    if (!inquiry || !canAccess(req.user, inquiry)) {
        return res.status(404).json({ error: 'Inquiry not found' });
    }

    // Get the full status history of this inquiry
    const events = await pool.query(
        `SELECT e.id, e.from_status, e.to_status, e.created_at, u.name AS user_name
     FROM inquiry_events e JOIN users u ON u.id = e.user_id
     WHERE e.inquiry_id = $1
     ORDER BY e.created_at ASC`,
        [id]
    );

    // Send the inquiry details, its history, and the status changes currently allowed
    res.json({
        inquiry,
        events: events.rows,
        allowed_transitions: ALLOWED_TRANSITIONS[inquiry.status]
    });
});

// These rules check whether the new status and version number are valid
const statusSchema = z.object({
    status: z.enum(STATUSES, { message: `Status must be one of: ${STATUSES.join(', ')}` }),
    version: z.number({ message: 'The current version is required' }).int().positive(),
});

// UPDATE: Change the status of an inquiry
inquiriesRouter.patch('/:id/status', async (req, res) => {
    const { id } = req.params;

    // Check whether the provided inquiry ID has the correct UUID format
    if (!UUID_RE.test(id)) {
        return res.status(400).json({ error: 'That is not a valid inquiry ID' });
    }

    // Check whether the new status and version sent by the frontend are valid
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error);

    const { status: newStatus, version } = parsed.data;

    const client = await pool.connect();

    try {
        // Start a transaction before changing the inquiry
        await client.query('BEGIN');

        // Find the inquiry and lock its database row.
        // This prevents two requests from changing the same inquiry at the same time.
        const { rows } = await client.query('SELECT * FROM inquiries WHERE id = $1 FOR UPDATE', [id]);
        const inquiry = rows[0];

        // Check whether the inquiry exists and whether the current user can access it
        if (!inquiry || !canAccess(req.user, inquiry)) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Inquiry not found' });
        }

        // Check whether the inquiry has been changed since the user last viewed it
        // If the version numbers are different, the frontend has outdated information
        if (inquiry.version !== version) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                error: 'This inquiry was changed by someone else. Reload to see the latest version',
                code: 'STALE_VERSION',
                current: inquiry,
            });
        }

        // Check whether the requested status change is allowed
        // For example, changing directly from "New" to "Resolved" may not be allowed
        if (!canTransition(inquiry.status, newStatus)) {
            await client.query('ROLLBACK');

            const allowed = ALLOWED_TRANSITIONS[inquiry.status];

            return res.status(409).json({
                error: `Cannot change from ${inquiry.status} to ${newStatus}. Allowed: ${allowed.join(', ')}`,
                code: 'INVALID_TRANSITION',
                allowed,
            });
        }

        // Update the inquiry status
        // Increase the version number so we can identify future changes
        // Also update the time when this inquiry was last modified
        const updated = await client.query(
            `UPDATE inquiries
       SET status = $1, version = version + 1, updated_at = now()
       WHERE id = $2 RETURNING *`,
            [newStatus, id]
        );

        // Save the status change in the inquiry history
        // This records the previous status, the new status, and who made the change
        await client.query(
            `INSERT INTO inquiry_events (inquiry_id, user_id, from_status, to_status)
       VALUES ($1, $2, $3, $4)`,
            [id, req.user.id, inquiry.status, newStatus]
        );

        // Save both the status update and the history entry
        await client.query('COMMIT');

        // Return the updated inquiry details to the frontend
        res.json({ inquiry: updated.rows[0] });

    } catch (err) {
        // Undo the changes if something goes wrong
        await client.query('ROLLBACK');
        throw err;

    } finally {
        // Release the database connection
        client.release();
    }
});