# Appear X

## Overview

This module provides an interface to control multiple encode or decode channels on an Appear X chassis.

The Appear UI can be fiddly to use, and difficult to adjust quickly. With this module you can easily change bitrate, colour space, audio channels, and latency with a couple of clicks.

![Screenshot](./assets/screenshot.png)

## API Migration Targets

The planned migration targets the following Appear API package versions:

| Package | Version |
| ------- | ------- |
| Xger (H.264/H.265 encoding) | 2.62 |
| hipTsEnc | 1.14 |
| hipTsDec | 1.10 |
| ipGateway | 1.56 |
| mmi | 5.1 |
| sdi | 1.28 |

These are migration targets, not verified support claims. Chassis and alarm reads use MMI 5.1, IP interface reads use ipGateway 1.56, and encoder status and video profile calls use Xger 2.62. Other encoder configuration and output reads and writes still use older versions until their write contracts are verified. The module does not directly use every package listed.

## Device Tests

These optional, read-only Jest checks connect to a real device and request chassis information, chassis settings and active alarms using MMI 5.1; IP interfaces and outputs using ipGateway 1.56; and encoder profiles, services and status using Xger 2.62. They also request board 4.0 input services using the worker's existing board endpoint, which has not yet been verified on a device. Device tests cover only fields and values BUG uses. They exercise the chassis, alarm, encoder-status and encoder workers and their consumers with device data. Encoder edit and save services use mocked writes and persistence; device write payloads and UI interactions are not tested.

The encoder configuration worker test feeds target-version responses into the current worker logic; it does not test its older production API versions. The tests do not exercise session refresh. Empty lists pass; they do not prove a card, interface, alarm or encoder configuration has been tested. Unexercised cases are reported in the test output. These tests do not run in CI or as part of the normal module tests.

From the repository root, with Docker running and network access to the device:

```sh
npm run test:device -- appear-x
```

The command builds the module test image and runs the checks interactively. Enter the device address, username and password when prompted, before Jest starts its tests. The password is not echoed or saved; the session token is passed to the tests through the Jest process environment. The existing API client accepts unverified HTTPS certificates, so use a trusted network. A failure returns a non-zero exit code.

## Configuration

| Field               | Default Value                                                                                                       | Description                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `id`                | `""`                                                                                                                | Unique identifier for this module instance (usually auto-generated).     |
| `needsConfigured`   | `true`                                                                                                              | Indicates whether the module has been configured since build.            |
| `title`             | `""`                                                                                                                | Human-readable title for this module instance, shown in the UI.          |
| `module`            | `"appear-x"`                                                                                                        | Internal name of the module.                                             |
| `description`       | `""`                                                                                                                | Optional text describing the module instance in the UI.                  |
| `notes`             | `""`                                                                                                                | Free-text field for extra notes about this configuration.                |
| `address`           | `""`                                                                                                                | IP address or hostname of the appear chassis                             |
| `username`          | `""`                                                                                                                | Username used to authenticate with the device                            |
| `password`          | `""`                                                                                                                | Password for the user                                                    |
| `protectedServices` | `[]`                                                                                                                | An array of service IDs which are disabled to prevent accidental changes |
| `ignoredAlarms`     | `["Freeze","No input bitrate","No video detected","No audio detected","Video PID missing", "PID missing on input"]` | An array of alarms which are ignored                                     |

---

## Capabilities

This module follows BUG’s standard capabilities model. For more information, see [BUG Capabilities Documentation]({DOCS_BASEURL}pages/development/capabilities.html).

| Type         | List |
| ------------ | ---- |
| **Exposes**  | None |
| **Consumes** | None |

---

## Device Configuration

- we recommend adding a specific 'BUG' user with write (but not admin) privileges
- BUG assumes that you have a separate video profile defined for each encode and decode service. Sharing them between services will get confusing ...
- CBR video bitrate can be changed in BUG. CVBR average bitrate is displayed, but bitrate changes must be made in the Appear UI.
- Protecting a service makes its BUG controls read-only. This is a UI safeguard only; API requests and the Appear UI can still change it.
- Adding audio or selecting an encoding source requires an audio profile. BUG initially selects the first available profile; you can choose another in the audio controls.
- Configure and select each service's test generator profile in the Appear UI before using its test generator controls in BUG. BUG cannot change or clear the selected test generator profile.
- Pending encoder edits are discarded when the worker restarts. BUG does not detect conflicting changes made in the Appear UI before saving.

## Status Checks

The status endpoint checks for fresh chassis data and a worker heartbeat. The worker refreshes its Appear X API session every 5 seconds and records a heartbeat after a successful refresh. If no successful heartbeat is recorded for 15 seconds, the module reports a critical status.

---

## Troubleshooting

- Encoder saves update the service, profiles and outputs separately. If a save fails, some changes may already be applied; check the device state before retrying. Pending changes are retained unless clearing them was already attempted.

---

## Known Limitations

- This module is still in development.
- BUG can add outputs only when an encoder has exactly one input service. Multi-service and unsupported output types are read-only; manage them in the Appear UI.
- The plan is to add MPEG decode, JPEG-XS encode and JPEG-XS decode in the future.
- The API is very fussy. Some specific combinations of settings can cause unpredictable results. Please report any issues via Github.
