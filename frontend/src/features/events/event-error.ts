
import axios from "axios";

export function getEventErrorMessage(
  error: unknown
): string {
  if (!axios.isAxiosError(error)) {
    return "An unexpected error occurred while publishing the event.";
  }

  if (
    error.code === "ECONNABORTED" ||
    error.code === "ETIMEDOUT"
  ) {
    return "The request timed out. The event may have been accepted. Use the same idempotency key when retrying.";
  }

  if (!error.response) {
    return "No response was received from the server. The event may have been accepted. Check your connection before retrying.";
  }

  switch (error.response.status) {
    case 400:
      return "Invalid event data. Check the event type, payload and idempotency key.";

    case 401:
      return "The API key is invalid, expired or revoked.";

    case 403:
      return "This API key is not authorized to publish the event.";

    case 409:
      return "This idempotency key has already been used with different event content.";

    case 413:
      return "The event payload exceeds the server's size limit.";

    case 429:
      return "Too many requests. Please wait before trying again.";

    default:
      if (error.response.status >= 500) {
        return "A server error occurred. The event may have been accepted. Check the event history before retrying.";
      }

      return "Unable to publish the event. Please try again.";
  }
}
