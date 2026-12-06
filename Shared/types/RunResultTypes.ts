// Defines the shared success and failure collections returned by batch workflows.
export interface RunFailure {
  companyId: string;
  reason: string;
}

export interface RunResult<T> {
  results: T[];
  failures: RunFailure[];
}
