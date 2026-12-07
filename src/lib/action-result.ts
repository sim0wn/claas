export type ActionFailure = {
  error: { fieldErrors?: Record<string, string[]>; message: string };
  success: false;
};

export type ActionResult<T> = ActionFailure | ActionSuccess<T>;

export type ActionSuccess<T> = { data: T; success: true };

export function fail(message: string, fieldErrors?: Record<string, string[]>) {
  return { error: { fieldErrors, message }, success: false } as const;
}

export function ok<const T>(data: T) {
  return { data, success: true } as const;
}
