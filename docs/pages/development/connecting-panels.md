---
title: Connecting Panels
parent: Module Authoring
layout: page
nav_order: 7
---

# Connecting Panels

Panels run in separate containers. A module that needs another panel's data must call that panel's API; it must never read another panel's database directly.

## Provide a Capability

1. Add the capability name to the provider module's `module.json` `capabilities` array.
2. Mount a route under `/api/capabilities` in the container API, for example `GET /api/capabilities/dhcp-server`.
3. Return the standard envelope `{ status: "success", data: <payload> }`.
4. Document the capability name, endpoint, payload schema, and failure behavior in [Module Capabilities]({{ site.baseurl }}/pages/development/capabilities.html).

Keep the endpoint contract stable and independent of the provider's internal database representation. Validate the response before consuming it.

## Select a Provider in Configuration

Use `BugConfigFormPanelSelect` for one provider or `BugConfigFormMultiPanelSelect` for several. The `capability` prop filters the available panels; the form stores the selected panel ID or IDs.

```jsx
<BugConfigFormPanelSelect
    name="dhcpSource"
    label="DHCP source"
    control={control}
    defaultValue={panelConfig.data.dhcpSource}
    capability="dhcp-server"
/>
```

For multiple providers, use `BugConfigFormMultiPanelSelect` and store an array of panel IDs. Treat both config fields as optional: handle no selection and a provider that is no longer available.

## Consume a Provider

Workers or services should call the provider's capability API and check both the response status and payload shape. On the module network, providers expose endpoints such as:

```text
http://<provider-panel-id>:<module-port>/api/capabilities/dhcp-server
```

Use the configured module port rather than hard-coding it. Apply a reasonable request timeout, report provider failures through the shared logger, and do not silently treat an invalid response as valid empty data.

See the [capability contracts]({{ site.baseurl }}/pages/development/capabilities.html), [worker guidance]({{ site.baseurl }}/pages/development/workers.html), and [module configuration guidance]({{ site.baseurl }}/pages/development/module-configuration.html).
