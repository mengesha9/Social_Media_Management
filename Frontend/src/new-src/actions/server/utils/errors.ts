export class ActionError extends Error {
  public statusCode: number;
  public errorCode: string;

  constructor(message: string, statusCode = 500, errorCode = 'INTERNAL_SERVER_ERROR') {
    super(message);
    this.name = 'ActionError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export class ValidationError extends ActionError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends ActionError {
  constructor(message: string) {
    super(message, 401, 'AUTHENTICATION_ERROR');
    this.name = 'AuthenticationError';
  }
}

export class NotFoundError extends ActionError {
  constructor(message: string) {
    super(message, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export class DatabaseError extends ActionError {
  constructor(message: string) {
    super(message, 500, 'DATABASE_ERROR');
    this.name = 'DatabaseError';
  }
}

export class ApiError extends ActionError {
  constructor(message: string) {
    super(message, 500, 'API_ERROR');
    this.name = 'ApiError';
  }
}

export type ActionErrorResult<T extends Record<string, unknown>> = {
  success: false;
  error: string;
} & T;

export const handleActionError = <T extends Record<string, unknown>>(
  error: unknown, 
  defaultValues: T
): ActionErrorResult<T> => {
  console.error(error);
  
  if (error instanceof ActionError) {
    return {
      success: false,
      error: error.message,
      ...defaultValues
    };
  }
  
  return {
    success: false,
    error: error instanceof Error ? error.message : 'An unknown error occurred',
    ...defaultValues
  };
}; 