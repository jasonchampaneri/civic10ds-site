// The new site has no logins: everyone is a visitor.
export function useCurrentUser() { return null; }
export function useUser() { return { user: null, isLoggedIn: false }; }
