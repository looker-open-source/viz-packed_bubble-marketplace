var path = require("path");

const webpack = require("webpack");
const TerserPlugin = require("terser-webpack-plugin");

const COPYRIGHT_BANNER = [
  "// © 2019 Google LLC.  All rights reserved.",
  "//",
  "// This software is subject to the Google Cloud Terms of Service, as",
  '// modified by the "General Software Terms" of the Google Cloud Service Specific Terms, available at: https://cloud.google.com/terms/service-terms.',
  "",
].join("\n");

var webpackConfig = {
  mode: "production",
  entry: {
    packed_bubble: "./src/bubble_chart/bubble_chart_container.js",
  },
  devServer: {
    static: { directory: "./dist" },
  },
  output: {
    hashFunction: 'sha256',
    filename: "bundle.js",
    path: path.join(path.resolve(__dirname), "/dist"),
    library: "[name]",
    libraryTarget: "umd",
  },
  resolve: {
    extensions: [".js"],
    modules: [path.join(__dirname, "../src"), "node_modules"],
  },
  optimization: {
    minimizer: [
      new TerserPlugin({
        extractComments: false,
      }),
    ],
  },
  plugins: [
    new webpack.BannerPlugin({
      banner: COPYRIGHT_BANNER,
      raw: true,
      entryOnly: true,
      test: /\.js$/,
      stage: webpack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 1,
    }),
  ],
  module: {
    rules: [
      { test: /\.(js|jsx)$/, use: [{loader: "babel-loader"}] },
      { test: /\.css$/, use: [{loader: "to-string-loader"}, {loader: "css-loader"}] },
      { test: /\.(woff|woff2|ttf|otf)$/, use: [{loader: "url-loader"}] },
    ],
  },
  stats: {},
};

module.exports = webpackConfig;
