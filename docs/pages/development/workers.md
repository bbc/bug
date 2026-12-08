---
title: Workers
parent: Module Authoring
nav_order: 4
layout: page
---

# Workers

Workers are background threads used to perform module work independently of API requests. Module workers commonly poll devices and store current data for API services and the client.

JavaScript files placed directly in a module container's `workers/` directory are started by BUG's Worker Manager. Files in `workers/tasks/` are task handlers; they are loaded by `@core/worker-taskmanager` and are not separate workers.

## Worker Structure

- Keep workers separate by connection method and capability responsibility. Use tasks to schedule related polling operations that share a worker's connection and context.
- Workers receive `workerData` from the Worker Manager, including the panel ID and relevant panel configuration.
- Send a `restartOn` list to the Worker Manager containing the config fields that require the worker's connection/session to be rebuilt.
- Use `@core/worker-taskmanager` to schedule functions from `workers/tasks/`. The `name` maps to a task file; `seconds` is the interval and optional `delay` staggers its start.

```javascript
workerTaskManager({
    tasks: [
        { name: "interfaces", seconds: 10 },
        { name: "system", seconds: 30, delay: 5 },
    ],
    context: { deviceApi, workerData, mongoSingle },
    baseDir: __dirname,
});
```

Each task handler exports an async function and receives the shared context. Keep it focused, and let the task manager prevent overlapping runs rather than adding a second polling loop.

## Lifecycle and Error Handling

- Catch startup failures at the worker entry point, log them with the shared logger, and exit non-zero so the supervisor can restart the worker.
- Handle task failures explicitly. Log and rethrow when a task cannot complete; do not assume a failed task automatically restarts its worker. Make retry or continue behavior deliberate.
- Keep polling intervals reasonable for the device and database. Use staggered task starts where simultaneous requests could overload a device.
- Use the task manager's retry option only when retrying an unmet prerequisite is appropriate.

All worker and task logs must use the [shared logger]({{ site.baseurl }}/pages/development/logging.html), never `console.*`.

## Cross-Panel Data Access

- Call the other panel's API or capability endpoint rather than accessing its database directly.
- Check the response envelope and expected payload before using the data. Treat an unavailable provider as an operational failure, not as valid empty data unless the capability contract says otherwise.
- See [Connecting Panels]({{ site.baseurl }}/pages/development/connecting-panels.html) for provider selection and capability contracts.

## Best Practices

- Keep worker/task responsibilities clear and use asynchronous I/O.
- Use `debug` for routine poll details, `warning` for recoverable problems, and `error` for exceptions or critical failures.
- Use TTLs for temporary data so stale values do not appear healthy indefinitely.
- Add focused tests for task behavior and run them through the module's Docker test setup.
