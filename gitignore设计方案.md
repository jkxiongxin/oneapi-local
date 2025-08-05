# .gitignore 设计方案

## 目标
为 oneapi 项目（TypeScript + Vite + 前后端分离）设计一份通用且覆盖全面的 .gitignore 文件，确保开发、构建、测试、部署等各阶段产生的无关文件不会被纳入版本控制。

---

## 推荐 .gitignore 内容

```plaintext
# Node
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
package-lock.json
yarn.lock
pnpm-lock.yaml

# Vite
dist/
.vite/

# TypeScript
*.tsbuildinfo

# Logs
logs/
*.log

# Env files
.env
.env.*

# VSCode
.vscode/
.history/

# Mac/Windows
.DS_Store
Thumbs.db

# Test coverage
coverage/
*.lcov

# Frontend build
/frontend/node_modules/
/frontend/dist/
/frontend/.vite/
/frontend/coverage/

# Others
*.local
*.swp
```

---

## Mermaid 目录结构说明

```mermaid
graph TD
  A[项目根目录]
  A --> B[.gitignore]
  A --> C[src/]
  A --> D[frontend/]
  D --> E[dist/]
  D --> F[node_modules/]
  D --> G[.vite/]
```

---

## 设计要点

- 忽略所有依赖包、构建产物、环境变量、日志、测试覆盖率、IDE 配置等。
- 前端子项目单独处理 node_modules、dist、.vite、coverage。
- 保证主项目与 frontend 子项目的冗余产物均被忽略。