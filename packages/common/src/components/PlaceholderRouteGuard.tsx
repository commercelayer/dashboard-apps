import { GenericPageNotFound, isMockedId } from "@commercelayer/app-elements"
import type { FC, ReactNode } from "react"
import { useLocation } from "wouter"

/**
 * Shows the not found page when the URL holds the id of a placeholder, the mock
 * resource drawn as a skeleton while the real one loads.
 *
 * The details hooks send no request for such an id, so they report neither a
 * loading state nor an error, and the page would show the mock's made-up values
 * as if they were real. Wrapping all the routes of an app covers its edit and
 * nested pages too.
 */
export const PlaceholderRouteGuard: FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [location] = useLocation()

  if (location.split("/").some(isMockedId)) {
    return <GenericPageNotFound />
  }

  return children
}
