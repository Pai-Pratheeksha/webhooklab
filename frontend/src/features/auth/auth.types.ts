export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthSession {
  user: User;
  accessToken: string;
}

export interface CurrentUserResponse {
  user: User;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
}