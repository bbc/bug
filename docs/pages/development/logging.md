---
title: Logging
parent: Module Authoring
nav_order: 9
layout: page
---

# Module Logging

Every module runtime file must use BUG's shared logger. This includes API app/server files, routes, services, utilities, workers, and task handlers. Do not call `console.log`, `console.warn`, `console.error`, or other `console` methods in module runtime code.

```javascript
const logger = require("@core/logger")(module);
```

The shared logger writes to the container output and applies BUG's standard formatting and metadata. View container output with `docker logs <container_name>` or `docker logs -f <container_name>`.

## Log Levels

- `logger.debug`: routine worker/task polling and detailed diagnostics.
- `logger.info`: normal service actions and meaningful lifecycle events.
- `logger.warning`: recoverable failures where execution can continue.
- `logger.error`: exceptions, fatal startup failures, and critical problems.

Avoid logging every routine operation at `info`; frequent poll details belong at `debug`. Include useful context such as a device or service identifier, but do not add filename-style prefixes to messages.

## Errors

Do not swallow errors. Log with the appropriate level and preserve the original error when propagating it:

```javascript
try {
    await updateDevice();
} catch (error) {
    logger.error(`Device update failed: ${error.stack || error.message}`);
    throw error;
}
```

Use `warning` rather than `error` only when the failure is recoverable and the task can safely continue. See [Module Error Handling]({{ site.baseurl }}/pages/development/error-handling.html) for route, service, and worker behavior.
