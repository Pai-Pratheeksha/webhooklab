import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL;

if (!baseURL) {
  throw new Error("VITE_API_BASE_URL is not configured");
}

const defaultConfig = {
  baseURL,

  timeout: 15000,

  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
};

export const api = axios.create(defaultConfig);

export const authApi = axios.create({
  ...defaultConfig,

  withCredentials: true,

  headers: {
    ...defaultConfig.headers,
    "X-CSRF-Protection": "1",
  },
});

let accessToken: string | null = null;

export function setAccessToken(
  token: string | null
): void {
  accessToken = token;

  if (token) {
    api.defaults.headers.common.Authorization =
      `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export function getAccessToken(): string | null {
  return accessToken;
}