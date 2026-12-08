---
title: Error Handling
parent: Module Authoring
nav_order: 8
layout: page
---

# Module Error Handling

Use one clear error path: services validate and perform work, routes propagate rejected promises, and the container app's final middleware logs and formats API errors. All logging must use the [shared logger]({{ site.baseurl }}/pages/development/logging.html).

## Route-Level Error Handling

Wrap asynchronous routes with `express-async-handler` so thrown errors reach the centralized middleware:

```javascript
const asyncHandler = require("express-async-handler");

router.get("/", asyncHandler(async (req, res) => {
    res.json({
        status: "success",
        data: await entryList(),
    });
}));
```

Keep routes thin. Do not duplicate `try/catch` blocks in routes when centralized error middleware is in place.

## Centralized API Error Middleware

Container API apps should have one final error middleware that:

- avoids sending a second response when headers have already been sent;
- uses an appropriate HTTP status, defaulting to 500 for unexpected failures;
- logs useful error context with the shared logger;
- returns the module's consistent error response, for example:

```json
{
  "status": "error",
  "message": "..."
}
```

## Service-Level Errors

Services should validate required input and config/database assumptions early, then throw actionable errors when work fails. Services return raw payloads; the route wraps successful results in the API response envelope.

If a service catches an error to add context, log it with the shared logger and rethrow the original error. Do not catch an error only to return `false`, an empty value, or a success-shaped response.

```javascript
const logger = require("@core/logger")(module);

module.exports = async (routeId) => {
    try {
        if (!routeId) {
            throw new Error("routeId is required");
        }

        return await enableRoute(routeId);
    } catch (error) {
        logger.error(`Failed to enable route ${routeId}: ${error.stack || error.message}`);
        throw error;
    }
};
```

## Worker and Task Errors

- Attach `main().catch(...)` to worker startup, log the fatal failure with the shared logger, and exit non-zero when the worker cannot initialize.
- For scheduled tasks, log and rethrow failures unless there is an explicit safe recovery path. Do not assume a failed task automatically restarts its worker.
- Use `debug` for routine worker operations, `warning` for recoverable failures, and `error` for exceptions or critical failures.

See [Workers]({{ site.baseurl }}/pages/development/workers.html) for task scheduling and lifecycle guidance.

## Status Services

Status checks report health conditions rather than command failures:

- Return `StatusItem` values for degraded states and `[]` for healthy/no-issue cases.
- Catch and log operational errors with the shared logger, then return `[]` as required by the status-check contract.
- Do not turn expected conditions such as “no data yet” into exceptions.

## Practical Rules

1. Use `express-async-handler` for asynchronous routes.
2. Keep one centralized JSON error middleware in the container API app.
3. Validate early in services, log useful context, and rethrow the original error.
4. Handle worker startup failures as fatal; make task retry/recovery behavior explicit.
5. In status checks, report health through status items rather than command-style exceptions.
