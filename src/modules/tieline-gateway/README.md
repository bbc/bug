# Tieline Gateway

## Overview

The tieline-gateway module provides control of Tieline's audio codec, including program managment, connection and parameter adjustment.
One of the main features is the ability to change connection parameters which other connections in the same group are already connected.

It also provides per-connection and overall statistics, as well as device alarms.

Use the menu at the top right of a stream to connect or disconnect all connections, or to control the selected TX connection.
The same menu can be used to edit the name of a stream in the loaded program when all streams are disconnected.
Use Protect to prevent accidental changes to a stream's controls in BUG. Protection is saved per program and stream;
it does not prevent program changes or changes made through the API or codec.

Before a BUG-initiated connection, the module sets each stream's caller ID to the codec hostname (or control address
if no hostname is set), followed by ` - ` and the stream name. This also updates protected streams. If a connection
is already active or the update fails, BUG logs a warning and continues the connection without updating caller IDs.
Renaming a stream also updates its caller ID. The configured caller ID is shown read-only on TX tabs in advanced mode.
Advanced mode also provides an Auto reconnect switch for each TX connection. Disconnect the connection before
changing it; the codec ignores this setting for connections in a failover set.

![Screenshot](./assets/screenshot1.png)
![Screenshot](./assets/screenshot2.png)
![Screenshot](./assets/screenshot3.png)
![Screenshot](./assets/screenshot4.png)

## Configuration

| Field             | Default Value       | Description                                                          |
| ----------------- | ------------------- | -------------------------------------------------------------------- |
| `id`              | `""`                | Unique identifier for this module instance (usually auto-generated). |
| `needsConfigured` | `true`              | Indicates whether the module has been configured since build.        |
| `title`           | `""`                | Human-readable title for this module instance, shown in the UI.      |
| `module`          | `"tieline-gateway"` | Internal name of the module.                                         |
| `description`     | `""`                | Optional text describing the module instance in the UI.              |
| `notes`           | `""`                | Free-text field for extra notes about this configuration.            |
| `address`         | `""`                | IP address or hostname of the MikroTik router to connect to.         |
| `username`        | `"bug"`             | Username used to authenticate with the MikroTik router.              |
| `password`        | `""`                | Password for the router user.                                        |
| `enabled`         | `false`             | Flag indicating whether this module instance is active.              |

---

## Capabilities

This module follows BUG’s standard capabilities model. For more information, see [BUG Capabilities Documentation]({DOCS_BASEURL}pages/development/capabilities.html).

| Type         | List     |
| ------------ | -------- |
| **Exposes**  | None     |
| **Consumes** | codec-db |

---
