# MikroTik NetFlow

## Overview

Monitor traffic flows on a MikroTik router

## Configuration

| Field                 | Default Value        | Description                                                          |
| --------------------- | -------------------- | -------------------------------------------------------------------- |
| `id`                  | `""`                 | Unique identifier for this module instance (usually auto-generated). |
| `needsConfigured`     | `true`               | Indicates whether the module has been configured since build.        |
| `title`               | `""`                 | Human-readable title for this module instance, shown in the UI.      |
| `module`              | `"mikrotik-netflow"` | Internal name of the module.                                         |
| `description`         | `""`                 | Optional text describing the module instance in the UI.              |
| `notes`               | `""`                 | Free-text field for extra notes about this configuration.            |
| `enabled`             | `false`              | Flag indicating whether this module instance is active.              |
| `address`             | `""`                 | MikroTik router IP address.                                          |
| `username`            | `""`                 | MikroTik router username.                                            |
| `password`            | `""`                 | MikroTik router password.                                            |
| `uplinkInterfaceName` | `"ether1"`           | MikroTik interface used as the uplink.                               |

## Capabilities

| Type         | List |
| ------------ | ---- |
| **Exposes**  | None |
| **Consumes** | None |

## Development Notes

- Container runtime source is in `container/`.
- Client source is in `client/`.
