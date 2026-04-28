module.exports = {
  moduleFileExtensions: ["js", "json", "ts"],
  rootDir: __dirname,
  testEnvironment: "node",
  testRegex: ".*\\.spec\\.ts$",
  transform: {
    "^.+\\.ts$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.json" }],
  },
};
