/**
 * Wraps fetch() with the auth header and a single place to handle an
 * expired/invalid token — demo tokens last 60 minutes, and without this every
 * page had to fail differently ("Request failed (401): Invalid token") instead
 * of just sending you back to log in again.
 */
export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = localStorage.getItem("raip_token");
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    localStorage.removeItem("raip_token");
    localStorage.removeItem("raip_user");
    window.location.href = "/login";
    throw new Error("Session expired — redirecting to login");
  }

  return res;
}
