/** @type {import("next-css-obfuscator").Options} */
module.exports = {
  enable: true,
  mode: "random",
  buildFolderPath: "./.next",
  classConversionJsonFolderPath: "./css-obfuscator",
  refreshClassConversionJson: false,
  allowExtensions: [".jsx", ".tsx", ".js", ".ts", ".html", ".rsc"],
  removeOriginalCss: false,
  enableJsAst: true,
};
