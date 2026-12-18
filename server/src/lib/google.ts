import { OAuth2Client } from "google-auth-library";

// This Client ID is public, so it is fine to keep in the code.
const clientId =
  process.env.GOOGLE_CLIENT_ID ??
  "877052470757-8kuns58posehavmt8j655g8ggeb3g3cp.apps.googleusercontent.com";

const client = new OAuth2Client(clientId);

// Checks the token with Google. Returns the email and name, or null if it is not valid.
export async function verifyGoogleToken(idToken: string) {
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    const payload = ticket.getPayload();
    if (!payload || !payload.email || !payload.email_verified) return null;
    return {
      email: payload.email.toLowerCase(),
      name: payload.name ?? payload.email.split("@")[0],
    };
  } catch {
    return null;
  }
}
