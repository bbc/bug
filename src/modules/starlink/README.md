# Starlink

## Overview

Monitor and control SpaceX Starlink dishes, using the local gRPC connection to the terminal.

Exposes the following functionality:

- Ability to reboot the dish
- Ability stow and unstow the dish
- Charts of hourly and instantaneous stats
- Provide an optional InfluxDB reporting endpoint to provide long term monitoring outside of bug

## Configuration

| Field                   | Default Value | Description                                                          |
| ----------------------- | ------------- | -------------------------------------------------------------------- |
| `id`                    | `""`          | Unique identifier for this module instance (usually auto-generated). |
| `needsConfigured`       | `true`        | Indicates whether the module has been configured since build.        |
| `title`                 | `""`          | Human-readable title for this module instance, shown in the UI.      |
| `module`                | `"starlink"`  | Internal name of the module.                                         |
| `description`           | `""`          | Optional text describing the module instance in the UI.              |
| `notes`                 | `""`          | Free-text field for extra notes about this configuration.            |
| `enabled`               | `false`       | Flag indicating whether this module instance is active.              |
| `address`               | `""`          | Starlink terminal IP address.                                        |
| `port`                  | `9200`        | Starlink gRPC port.                                                  |
| `interval`              | `60`          | Stats polling interval in seconds.                                   |
| `telemetry`             | `false`       | Whether to report Starlink stats to an InfluxDB server or not.       |
| `telemetryUrl`          | `""`          | InfluxDB v2 server URL                                               |
| `telemetryToken`        | `""`          | InfluxDB v2 authentication token, optional.                          |
| `telemetryOrganization` | `""`          | InfluxDB v2 organisation name.                                       |
| `telemetryBucket`       | `""`          | InfluxDB v2 bucket name.                                             |

## Capabilities

| Type         | List |
| ------------ | ---- |
| **Exposes**  | None |
| **Consumes** | None |

## Development Notes

- Container runtime source is in `container/`.
- Client source is in `client/`.
