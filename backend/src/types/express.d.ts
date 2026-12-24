export {};

declare global {
  namespace Express {
    interface Request {
      userId?: string;

      apiKeyId?: string;
      projectId?: string;
      sessionId?: string;
    }
  }
}