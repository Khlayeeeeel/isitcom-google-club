const supabaseUrl = (import.meta.env.NEXT_PUBLIC_SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL)?.trim().replace(/\/+$/, "");
const publishableKey = (import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)?.trim();
const cooldownKey = "igc-application-cooldown";
const browserCooldownMs = 60_000;

/** Names of the settings that are empty, so a screen can say what to add. */
export function getMissingSupabaseSettings() {
  const missing = [];
  if (!supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!publishableKey) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return missing;
}

export function getSupabaseConfig() {
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Supabase is not configured. Missing database URL or public key.");
  }

  let url;
  try {
    url = new URL(supabaseUrl);
  } catch {
    throw new Error("Applications are temporarily unavailable. The database configuration is invalid.");
  }

  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("Applications are temporarily unavailable. A secure database connection is required.");
  }

  return { url: url.toString().replace(/\/$/, ""), key: publishableKey };
}

export function isSupabaseConfigured() {
  try {
    getSupabaseConfig();
    return true;
  } catch {
    return false;
  }
}

function getFriendlyError(status, payload) {
  if (status === 429 || payload?.code === "RATE_LIMITED") {
    return "Too many applications were sent. Please wait before trying again.";
  }
  if (status === 400 || payload?.code === "22023" || payload?.code === "23514") {
    return "Please check your answers and try again.";
  }
  if (status === 409 || payload?.code === "23505") {
    return "An application with these details has already been submitted.";
  }
  return "The application service is temporarily unavailable. Please try again later.";
}

/**
 * Public submission of a club application through the secured RPC.
 */
export async function submitClubApplication(values) {
  const { url, key } = getSupabaseConfig();
  try {
    const lastSubmission = Number(window.localStorage.getItem(cooldownKey));
    if (Number.isFinite(lastSubmission) && Date.now() - lastSubmission < browserCooldownMs) {
      throw new Error("Please wait one minute before sending another application.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Please wait")) throw error;
  }

  let response;
  try {
    response = await fetch(`${url}/rest/v1/rpc/submit_club_application`, {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_full_name: values.name.trim(),
        p_email: values.email.trim().toLowerCase(),
        p_study_year: values.year,
        p_field_of_study: values.field.trim(),
        p_department: values.department,
        p_motivation: values.motivation.trim() || null,
        p_website: values.website,
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Could not reach the application service. Check your connection and try again.");
  }

  const responsePayload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(getFriendlyError(response.status, responsePayload));
  }

  try {
    window.localStorage.setItem(cooldownKey, String(Date.now()));
  } catch {
    // Storage can be unavailable in private browsing; server limits still apply.
  }
}

/**
 * Public registration for a workshop certificate (full name, workshop name, email).
 * The table is not readable by the browser; only this RPC is public.
 */
export async function submitCertifRegistration(values) {
  const { url, key } = getSupabaseConfig();
  let response;
  try {
    response = await fetch(`${url}/rest/v1/rpc/submit_certif_registration`, {
      method: "POST",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_full_name: values.name.trim(),
        p_workshop_name: values.workshop.trim(),
        p_email: values.email.trim().toLowerCase(),
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Could not reach the registration service. Check your connection and try again.");
  }

  const payload = await response.json().catch(() => null);
  if (response.ok) return payload;

  if (payload?.code === "23505") {
    throw new Error("This email is already registered for a certificate.");
  }
  // 22023 also carries the "registration is closed" message from the database lock.
  if (payload?.code === "22023") {
    throw new Error(payload?.message || "Please check your details and try again.");
  }
  throw new Error("The registration service is temporarily unavailable. Please try again later.");
}

/**
 * Universal REST fetch for Supabase PostgREST endpoints.
 */
export async function supabaseRestFetch(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  const { token = null, ...fetchOptions } = options;
  const headers = {
    apikey: key,
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(fetchOptions.headers || {}),
  };

  const response = await fetch(`${url}/rest/v1${path.startsWith("/") ? path : `/${path}`}`, {
    ...fetchOptions,
    headers,
    signal: fetchOptions.signal || AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => null);
    const message = errorPayload?.message || errorPayload?.error_description || `Supabase REST error: ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.payload = errorPayload;
    throw err;
  }

  if (response.status === 204) return null;
  return response.json();
}

/**
 * Supabase GoTrue Auth REST fetch.
 */
export async function supabaseAuthFetch(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  const { token = null, ...fetchOptions } = options;
  const headers = {
    apikey: key,
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(fetchOptions.headers || {}),
  };

  const response = await fetch(`${url}/auth/v1${path.startsWith("/") ? path : `/${path}`}`, {
    ...fetchOptions,
    headers,
    signal: fetchOptions.signal || AbortSignal.timeout(15_000),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.msg || payload?.error_description || payload?.message || `Auth error: ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.payload = payload;
    throw err;
  }

  return payload;
}

/**
 * Supabase Storage REST upload helper.
 */
export async function supabaseStorageUpload(bucket, filePath, file, token) {
  const { url, key } = getSupabaseConfig();
  const cleanPath = filePath.replace(/^\/+/, "");
  const endpoint = `${url}/storage/v1/object/${bucket}/${cleanPath}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "x-upsert": "true",
      "Content-Type": file.type || "application/octet-stream",
    },
    body: file,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.message || payload?.error || `Upload failed with status ${response.status}`);
  }

  // Return public URL
  return `${url}/storage/v1/object/public/${bucket}/${cleanPath}`;
}
