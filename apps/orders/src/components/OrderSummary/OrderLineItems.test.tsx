import type { Order } from "@commercelayer/sdk"
import { renderToStaticMarkup } from "react-dom/server"
import { makeOrder } from "#mocks"
import { OrderLineItems } from "./OrderLineItems"

vi.mock("@commercelayer/app-elements", async (importOriginal) => {
  return {
    ...((await importOriginal()) satisfies Record<string, unknown>),
    useTokenProvider: () => ({ canUser: () => true, user: null }),
    useCoreSdkProvider: () => ({ sdkClient: {} }),
    useCoreApi: () => ({ data: undefined, isLoading: false, mutate: vi.fn() }),
  }
})

const order: Order = { ...makeOrder(), status: "editing" }

function renderOrder(isLoading: boolean): HTMLElement {
  const container = document.createElement("div")
  container.innerHTML = renderToStaticMarkup(
    <OrderLineItems title="Summary" order={order} isLoading={isLoading} />,
  )
  return container
}

/** The innermost element holding exactly the given text. */
function findByText(container: HTMLElement, text: string): Element | undefined {
  return [...container.querySelectorAll("*")]
    .filter((element) => element.textContent?.trim() === text)
    .at(-1)
}

describe("OrderLineItems", () => {
  test.each([
    "$141.60",
    "apps.orders.actions.adjust_total",
    "apps.orders.actions.add_item",
  ])("draws %s as a skeleton only while the order is loading", (text) => {
    const skeleton = ".animate-pulse"

    const loading = findByText(renderOrder(true), text)
    expect(loading).toBeDefined()
    expect(loading?.closest(skeleton)).not.toBeNull()

    const loaded = findByText(renderOrder(false), text)
    expect(loaded).toBeDefined()
    expect(loaded?.closest(skeleton)).toBeNull()
  })
})
