import { Routes } from "@commercelayer/app-elements"
import { PlaceholderRouteGuard } from "dashboard-apps-common/src/components/PlaceholderRouteGuard"
import type { FC } from "react"
import { Router } from "wouter"
import { appRoutes } from "./data/routes"

interface AppProps {
  routerBase?: string
}

export const App: FC<AppProps> = ({ routerBase }) => {
  return (
    <Router base={routerBase}>
      <PlaceholderRouteGuard>
        <Routes
          routes={appRoutes}
          list={{
            home: {
              component: async () => await import("#pages/ShipmentList"),
            },
            list: {
              component: async () => await import("#pages/ListRedirect"),
            },
            details: {
              component: async () => await import("#pages/ShipmentDetails"),
            },
          }}
        />
      </PlaceholderRouteGuard>
    </Router>
  )
}
