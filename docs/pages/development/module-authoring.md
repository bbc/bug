---
title: Module Authoring
parent: Development
nav_order: 1
has_children: true
layout: page
---

# Writing a BUG Module

This guide is the end-to-end path for building a module. Use the linked pages for detailed contracts and examples; update those references when a convention changes.

## 1. Start the development environment

Follow the [development environment setup]({{ site.baseurl }}/pages/development/index.html#installation) and understand the [project layout]({{ site.baseurl }}/pages/development/layout.html). Modules live in `src/modules/<module-name>`. A module is the reusable implementation; a panel is a configured instance of that module.

## 2. Create the module structure

A typical module contains:

```text
src/modules/<module-name>/
+-- module.json
+-- README.md
+-- CHANGELOG.md
+-- client/
|   +-- Module.jsx
|   +-- panels/
+-- container/
    +-- Dockerfile
    +-- Dockerfile.test
    +-- package.json
    +-- api/
    +-- services/
    +-- workers/
        +-- worker-<connection>.js
        +-- tasks/
```

The exact files depend on the module. Client-only modules do not need device polling; a module without a container should follow the repository's existing examples for that module type.

## 3. Define metadata and configuration

Use `module.json` for module metadata, capabilities, container requirements, and `defaultconfig`. Keep panel configuration for persistent settings such as address, credentials, and user choices. Treat custom config values as optional: code must handle missing or null values.

Implement a `ConfigPanel.jsx` with BUG's config controls. Use the standard variant for configuration forms and use live validation only when the container implements the matching validation endpoint.

See [Module Configuration]({{ site.baseurl }}/pages/development/module-configuration.html) and [Live Validation]({{ site.baseurl }}/pages/development/live-validation.html).

## 4. Separate the client, routes, and services

The client should call the panel's proxied API, not contact the device directly. Keep API routes thin: validate/translate request input as needed, call a service, and wrap the result in the standard response envelope:

```javascript
router.get("/", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await itemList(),
    });
}));
```

Services own device and data operations and return raw payloads. Throw on real failures so centralized API error middleware can report them. Use `express-async-handler` for asynchronous routes.

See [Error Handling]({{ site.baseurl }}/pages/development/error-handling.html) and [Module Data Management]({{ site.baseurl }}/pages/development/module-data.html).

## 5. Poll devices with workers and tasks

Do not fetch device state in response to UI polling requests. Workers collect it on a schedule and save it for API services and the UI to read.

Use a worker for a distinct connection method and capability responsibility. Schedule related polling operations as task handlers under `workers/tasks/` with `@core/worker-taskmanager`. Include the config fields that require a connection restart in `restartOn`, and handle fatal startup errors explicitly.

See [Workers]({{ site.baseurl }}/pages/development/workers.html) and [Module Data Management]({{ site.baseurl }}/pages/development/module-data.html).

## 6. Implement status and integrations

Implement the standard status endpoint. Return a default status for the healthy baseline and separate status checks for stale or degraded data. If the module provides a capability, declare it in `module.json` and expose its documented API contract. Consumers must call the provider API rather than access another panel's database.

See [Status Handling]({{ site.baseurl }}/pages/development/status-handling.html), [Capabilities]({{ site.baseurl }}/pages/development/capabilities.html), and [Connecting Panels]({{ site.baseurl }}/pages/development/connecting-panels.html).

## 7. Use the shared logger

All module runtime files must use BUG's shared logger, including API app/server files, services, utilities, workers, and task handlers. Do not use `console.*` in module runtime code.

```javascript
const logger = require("@core/logger")(module);
```

Use `debug` for routine polling/task details, `info` for normal service actions, `warning` for recoverable problems, and `error` for exceptions or critical failures. Keep messages useful and avoid filename-style prefixes.

See [Module Logging]({{ site.baseurl }}/pages/development/logging.html).

## 8. Test and document the module

Container modules should provide `container/Dockerfile.test` and a Docker-based test command in `container/package.json`. Add focused tests for the module's behavior; a successful command that skips because no tests exist is not test coverage.

Optional device tests should cover only fields and values BUG actually uses, rather than the device's entire API. Keep them separate from normal tests and CI, and report when device configuration leaves a check unexercised.

See [Device Tests]({{ site.baseurl }}/pages/development/device-tests.html) for running and writing these checks.

Write module documentation in `README.md`, keep `CHANGELOG.md` current, and update `module.json` metadata. The docs site generates module pages from those files; do not hand-edit generated module pages.

See [Docker and BUG]({{ site.baseurl }}/pages/development/docker.html) and [Documentation Workflow]({{ site.baseurl }}/pages/development/documentation.html).

## Before considering the module ready

- Check missing and null configuration values.
- Confirm route responses and errors follow the module API conventions.
- Confirm workers restart on the config fields they actually depend on.
- Confirm routine runtime logging uses only the shared logger.
- Run the module's Docker tests and the relevant client/server checks.
- Update the module README and changelog for user-visible changes.
