function decodeToken(
  token: string
): Record<string, unknown> | null {
  try {
    const parts = token.split(".");

    if (parts.length !== 3) {
      return null;
    }

    const base64 = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const padded = base64.padEnd(
      Math.ceil(base64.length / 4) * 4,
      "="
    );

    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

export function getTokenExpiration(
  token: string
): number | null {
  const payload = decodeToken(token);

  if (
    typeof payload?.exp !== "number" ||
    !Number.isFinite(payload.exp)
  ) {
    return null;
  }

  return payload.exp * 1000;
}

export function getTokenSessionId(
  token: string
): string | null {
  const payload = decodeToken(token);

  return typeof payload?.sid === "string"
    ? payload.sid
    : null;
}

export function isTokenExpired(
  token: string
): boolean {
  const expiration = getTokenExpiration(token);

  return (
    expiration === null ||
    expiration <= Date.now()
  );
}