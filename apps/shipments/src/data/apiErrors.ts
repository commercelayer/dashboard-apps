import { parseApiError } from "@commercelayer/app-elements"

/**
 * The messages of a failed API call, one per error, to show as they are.
 */
export function getApiErrorMessages(
  error: unknown,
  fallback: string,
): string[] {
  return parseApiError(error, fallback).map(
    (apiError) => apiError.detail ?? apiError.title ?? fallback,
  )
}
