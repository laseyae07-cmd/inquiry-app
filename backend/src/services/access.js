// Check whether the logged-in user is an admin
export function canSeeAll(user) {
    // Admins are allowed to see all inquiries
    return user.role === 'admin';
}

// Check whether the user is allowed to access a specific inquiry
export function canAccess(user, inquiry) {
    // Allow access if the user is an admin or if they created this inquiry
    return canSeeAll(user) || inquiry.created_by === user.id;
}