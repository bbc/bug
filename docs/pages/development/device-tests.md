---
title: Device Tests
parent: Module Authoring
nav_order: 11
layout: page
---

# Device Tests

Device tests are optional checks against a real device. They complement, but do not replace, module container tests. They are separate from normal tests and CI.

Tests should cover only fields and values BUG actually uses, not the device's entire API. Report cases that were not exercised because the device has no relevant configuration; an empty result does not prove that a feature was tested.

## Running device tests

From the repository root, with Docker running and network access to the device:

```sh
npm run test:device -- <module-name>
```

The command builds the module's test image and runs Jest interactively. Enter the connection details requested by the module. Secret input is not echoed. A failing test returns a non-zero exit code; Jest failure reports omit code excerpts and stack traces.

Device tests should be read-only by default. When testing services that would otherwise change device settings, mock persistence and device writes unless the user explicitly opts in to a device write. The launcher does not enforce read-only access.

Do not pass credentials in command-line arguments, save them in the repository or include them in logs. Credentials or session tokens held in a test process's environment may be visible to other processes with sufficient access.

## Adding tests to a module

The launcher expects:

- A `container/Dockerfile.test` whose image uses `/home/node/module` as its working directory and includes the module code, its dependencies and Jest.
- A `device-tests/jest.config.cjs` in the module directory.

The launcher mounts the module's `device-tests/` directory read-only at `/home/node/module/device-tests/`. It also mounts shared helpers at `/home/node/module/device-test-shared/`. Module-specific setup, authentication, sessions, mocks and tests remain the module's responsibility.

A module's setup can request its own fields:

```js
const prompt = require("../device-test-shared/prompt");
const { token } = await prompt([{ name: "token", label: "Token: ", secret: true }]);
```

Pass an array of `{ name, label, secret, trim }` objects; `secret: true` hides input and `trim: true` trims it. The module must validate the inputs and avoid logging secrets.

Modules using `@core/logger` can add `<rootDir>/device-test-shared/logging.js` to Jest's `setupFiles` to suppress debug and info logs while retaining warnings and errors without stack traces. This logging setup does not apply to Jest's global setup.

