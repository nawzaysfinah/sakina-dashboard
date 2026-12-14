// Fails closed: an unset DASHBOARD_TOKEN must never match a missing cookie.
export function isAuthed(cookieValue) {
  const token = process.env.DASHBOARD_TOKEN;
  return Boolean(token) && cookieValue === token;
}
