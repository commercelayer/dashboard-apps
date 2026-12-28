import { PlaceholderRouteGuard } from "dashboard-apps-common/src/components/PlaceholderRouteGuard"
import type { FC } from "react"
import { Route, Router, Switch } from "wouter"
import { ErrorNotFound } from "#pages/ErrorNotFound"
import { ListRedirect } from "#pages/ListRedirect"
import { StockTransferDetails } from "#pages/StockTransferDetails"
import { StockTransfersList } from "#pages/StockTransfersList"
import { appRoutes } from "./data/routes"

interface AppProps {
  routerBase?: string
}

export const App: FC<AppProps> = ({ routerBase }) => {
  return (
    <Router base={routerBase}>
      <PlaceholderRouteGuard>
        <Switch>
          <Route path={appRoutes.home.path}>
            <StockTransfersList />
          </Route>
          <Route path={appRoutes.list.path}>
            <ListRedirect />
          </Route>
          <Route path={appRoutes.details.path}>
            <StockTransferDetails />
          </Route>
          <Route>
            <ErrorNotFound />
          </Route>
        </Switch>
      </PlaceholderRouteGuard>
    </Router>
  )
}
