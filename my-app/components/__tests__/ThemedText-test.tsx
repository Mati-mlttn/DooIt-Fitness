import * as React from "react";
import renderer from "react-test-renderer";

import { ThemedText } from "../ThemedText";

jest.mock("../ThemeProvider", () => {
  const { themes } = jest.requireActual("@/constants/theme");

  return {
    useTheme: () => ({
      colors: themes.light,
      isDark: false,
      mode: "light",
      setMode: jest.fn(),
    }),
  };
});

it("renders correctly", () => {
  const tree = renderer
    .create(<ThemedText>Snapshot test!</ThemedText>)
    .toJSON();

  expect(tree).toMatchSnapshot();
});
