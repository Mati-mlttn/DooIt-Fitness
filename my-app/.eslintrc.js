// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: "expo",
  ignorePatterns: ["/dist/*"],
  rules: {
    // forwardRef components are already named by their const binding.
    "react/display-name": "off",
  },
};
