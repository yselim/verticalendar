import { render } from "@testing-library/react-native"

import { Text } from "./Text"

describe("Text", () => {
  it("renders the text prop", async () => {
    const { getByText } = await render(<Text text="Test string" />)
    expect(getByText("Test string")).toBeDefined()
  })

  it("renders children when no text prop is given", async () => {
    const { getByText } = await render(<Text>Child text</Text>)
    expect(getByText("Child text")).toBeDefined()
  })
})
