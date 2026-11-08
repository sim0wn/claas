export type ValidationResult = {
  validation?: {
    fieldErrors?: Record<string, string[]>;
    formErrors?: string[];
  };
};
