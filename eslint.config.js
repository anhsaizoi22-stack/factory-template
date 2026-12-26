import tseslint from "typescript-eslint";

/** Lớp được phép gọi nhau thế nào: xem docs/architecture.md. */
function layer(name, forbidden, hint) {
  return {
    files: [`src/${name}/**/*.ts`],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: forbidden.map((regex) => ({ regex, message: hint })),
      }],
      "no-restricted-syntax": ["error", {
        selector: "ImportExpression",
        message: "Không import động: nó lách được luật ranh giới lớp. Dùng import thường ở đầu tệp.",
      }],
    },
  };
}

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", ".tools/", "evidence/", "playwright-report/", "test-results/"] },
  {
    files: ["**/*.ts"],
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
    },
  },
  {
    files: ["tests/**/*.ts"],
    rules: {
      "no-restricted-syntax": ["error", {
        selector: "CallExpression MemberExpression[property.name=/^(skip|skipIf|runIf|only|todo|fixme|fails)$/]",
        message: "Không tắt hay lọc test. Nếu test sai so với spec đã duyệt thì sửa test và nói rõ trong PR.",
      }],
    },
  },
  layer("domain", ["^node:", "(^|/)(server|web)/", "^[^.]"],
    "domain chỉ chứa logic thuần, không gọi server, web, Node hay thư viện ngoài. Hãy truyền dữ liệu vào qua tham số."),
  layer("web", ["(^|/)server/", "^node:"],
    "web chạy trong trình duyệt nên không import server hay Node. Hãy gọi qua HTTP, hoặc chuyển phần dùng chung vào domain."),
  layer("server", ["(^|/)web/"],
    "server không import mã của web. Hãy chuyển phần dùng chung vào domain."),
);
