// Store all the allowed status changes in one place
export const ALLOWED_TRANSITIONS = {
    // A new inquiry can only move to In Progress
    'New': ['In Progress'],

    // An inquiry in progress can move back to New or move to Resolved
    'In Progress': ['New', 'Resolved'],

    // A resolved inquiry can be reopened by moving it back to In Progress
    'Resolved': ['In Progress'],
};

// Check whether a status change is allowed
export function canTransition(from, to) {
    // Get the allowed next statuses and check whether the requested status is included
    return (ALLOWED_TRANSITIONS[from] ?? []).includes(to);
}