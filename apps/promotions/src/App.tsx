import { Routes } from "@commercelayer/app-elements"
import { PlaceholderRouteGuard } from "dashboard-apps-common/src/components/PlaceholderRouteGuard"
import type { FC } from "react"
import { Router } from "wouter"
import { appRoutes } from "#data/routes"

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
              component: async () => await import("#pages/PromotionListPage"),
            },
            promotionList: {
              component: async () => await import("#pages/ListRedirect"),
            },
            promotionDetails: {
              component: async () =>
                await import("#pages/PromotionDetailsPage"),
            },
            editPromotion: {
              component: async () => await import("#pages/EditPromotionPage"),
              overlay: true,
            },
            newSelectType: {
              component: async () => await import("#pages/NewSelectTypePage"),
              overlay: true,
            },
            newPromotion: {
              component: async () => await import("#pages/NewPromotionPage"),
              overlay: true,
            },
            newPromotionActivationRule: {
              component: async () =>
                await import("#pages/NewPromotionActivationRulePage"),
              overlay: true,
            },
          }}
        />
      </PlaceholderRouteGuard>
    </Router>
  )
}
