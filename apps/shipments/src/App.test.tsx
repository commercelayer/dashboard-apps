import { render, screen } from "@testing-library/react"
import { App } from "./App"

vi.mock("#pages/ShipmentDetails", () => ({
  default: () => <div>shipment details page</div>,
}))

function renderAt(path: string): void {
  window.history.replaceState(null, "", path)
  render(<App routerBase="/shipments" />)
}

describe("App", () => {
  test("opens the details of a shipment", async () => {
    renderAt("/shipments/list/NMWYhbGorj")

    expect(await screen.findByText("shipment details page")).toBeDefined()
  })

  test("shows the not found page for a placeholder id", () => {
    renderAt("/shipments/list/fake-abc")

    expect(screen.getByText("common.routes.page_not_found")).toBeDefined()
  })
})
