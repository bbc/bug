---
title: Capabilities
parent: Module Authoring
nav_order: 6
layout: page
---

# Module Capabilities

A capability is a stable API contract that lets one module consume data from another without depending on the provider's internal implementation or database.

Providers declare capability names in the `capabilities` array in `module.json` and expose the matching route under `/api/capabilities/<capability-name>`. BUG proxies the provider endpoint at `/container/{panelid}/capabilities/<capability-name>`. Responses use the standard `{ status: "success", data: ... }` envelope.

Consumers should select a provider by its declared capability and call its API. They must not access the provider's database directly. See [Connecting Panels]({{ site.baseurl }}/pages/development/connecting-panels.html).

## `dhcp-server`

Used by network devices that provide DHCP leases. Consumers can use leases to provide friendly names when only the MAC or IP address is known.

Provider route: `/api/capabilities/dhcp-server`<br />
BUG proxy route: `/container/{panelid}/capabilities/dhcp-server`

The `data` value is an array of leases with these fields:

| Field | Description |
| --- | --- |
| `mac` | MAC address |
| `address` | IP address |
| `hostname` | Active hostname for the device |
| `comment` | Optional comment |
| `active` | Whether the lease is active |
| `static` | Whether the lease is static |

## `video-router`

Used by video routers to provide routing information to other devices in the broadcast chain, such as a multiviewer.

Provider route: `/api/capabilities/video-router`<br />
BUG proxy route: `/container/{panelid}/capabilities/video-router`

The `data` value is an array of routes:

| Field | Description |
| --- | --- |
| `outputIndex` | Zero-based index of the router output |
| `outputLabel` | Output label |
| `inputIndex` | Zero-based index of the routed source |
| `inputLabel` | Label of the routed source |

## `codec-db` (Provisional)

This capability is intended to share codec information with codec modules, for example to populate a device selection list. The current provider returns its stored `codecs` payload unchanged.

Provider route: `/api/capabilities/codec-db`<br />
BUG proxy route: `/container/{panelid}/capabilities/codec-db`

The payload schema and compatibility/versioning rules are not defined. Treat this capability as provisional: consumers must not depend on undocumented fields, and the schema should be agreed and documented before it is treated as a stable cross-module contract.
