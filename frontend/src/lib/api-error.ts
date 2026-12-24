import axios from "axios";

interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    if (error.code === "ECONNABORTED") {
      return "The request timed out. Please try again.";
    }

    if (!error.response) {
      return "Unable to connect to the server. Please try again.";
    }

    const message = error.response.data?.error?.message;

    if (typeof message === "string" && message.length > 0) {
      return message;
    }

    if (error.response.status === 429) {
      return "Too many requests. Please try again later.";
    }

    if (error.response.status >= 500) {
      return "A server error occurred. Please try again later.";
    }

    return "The request could not be completed.";
  }

  return "An unexpected error occurred.";
}