import { render, screen } from "@testing-library/react"
import type { FC, ReactNode } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { makePercentageDiscountPromotion } from "#mocks"
import { ruleBuilderConfig } from "./config"

const Form: FC<{ children: ReactNode }> = ({ children }) => {
  const methods = useForm()
  return <FormProvider {...methods}>{children}</FormProvider>
}

const promotion = makePercentageDiscountPromotion()

describe("ruleBuilderConfig", () => {
  test("names the value fields that show no label", () => {
    const { Component: CustomerEmail } = ruleBuilderConfig.customer_email
    const { Component: CustomerSubscription } =
      ruleBuilderConfig.customer_customer_subscriptions_reference

    render(
      <Form>
        <CustomerEmail promotion={promotion} />
        <CustomerSubscription promotion={promotion} />
      </Form>,
    )

    expect(
      screen.getByRole("textbox", { name: "Customer email" }),
    ).toBeDefined()
    expect(
      screen.getByRole("textbox", { name: "Customer subscription" }),
    ).toBeDefined()
  })

  test("names the customer status select", () => {
    const { Component: CustomerStatus } = ruleBuilderConfig.customer_status

    render(
      <Form>
        <CustomerStatus promotion={promotion} />
      </Form>,
    )

    expect(
      screen.getByRole("combobox", { name: "Customer status" }),
    ).toBeDefined()
  })
})
