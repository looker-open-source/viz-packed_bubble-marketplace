// © 2019 Google LLC.  All rights reserved.
//
// This software is subject to the Google Cloud Terms of Service, as
// modified by the "General Software Terms" of the Google Cloud Service Specific Terms, available at: https://cloud.google.com/terms/service-terms.

module.exports = {
  testEnvironment: "jest-environment-jsdom",
  testMatch: ["**/__tests__/**/*.test.js", "**/?(*.)+(spec|test).js"],
  moduleNameMapper: {
    "\\.(css|woff|woff2|ttf|otf)$": "<rootDir>/src/__mocks__/styleMock.js",
  },
  transform: {
    "^.+\\.jsx?$": [
      "babel-jest",
      {
        babelrc: false,
        presets: [["@babel/preset-env", { targets: { node: "current" } }], "@babel/preset-react"],
      },
    ],
  },
  transformIgnorePatterns: [
    "/node_modules/(?!(d3|d3-.*|internmap|delaunator|robust-predicates)/)",
  ],
};
