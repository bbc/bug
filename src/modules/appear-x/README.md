# Appear X

Control and monitor MPEG encoder and decoder services on Appear X10 and X20 chassis from BUG.

![Screenshot](./assets/screenshot.png)

## Setup

Use a dedicated Appear X account with write permissions but without administrator access. The API client accepts unverified HTTPS certificates, so connect over a trusted network.

| Panel setting | What it does |
| --- | --- |
| **IP Address or FQDN** | Accepts an IPv4 address or hostname. Live validation checks TCP reachability on port 443. |
| **Username / Password** | Live validation checks whether the credentials can log in to the Appear X API. It does not verify write permissions. |
| **Default QoS (DSCP)** | Sets the DSCP value for new encoder IP outputs only. Range: 0–63; default: 26. |
| **Codec Database Source** | Optional Codec API Poller panel, such as Codex. Uses BUG's [`codec-db` capability]({DOCS_BASEURL}pages/development/capabilities.html) to suggest encoder output destinations. |
| **Alarms to ignore** | Hides alarms whose text matches one of the configured phrases, including partial matches. Applies to encoders and decoders. |

### Required API packages

These are API package versions, not chassis firmware versions.

| Package | Minimum version |
| --- | --- |
| Xger (H.264/H.265 encoding) | 2.65 |
| hipTsEnc | 1.14 |
| hipTsDec | 1.10 |
| ipGateway | 1.56 |
| mmi | 5.1 |
| sdi | 1.28 |

## Working with services

Edits on the encoder and decoder detail pages are staged until you choose **Save**. Choose **Cancel** to discard them. Unsaved changes appear as a warning on the service list and detail page, not as a chassis alarm. Unsaved drafts are lost if the device worker restarts.

Save is not atomic. Encoder settings, profiles and IP outputs are written separately; decoder changes are applied in input, audio, then output order. If a save fails, check the device before retrying or cancelling: earlier writes may already have taken effect. BUG uses polled data, so avoid editing the same service concurrently in the Appear UI.

Use the service list to protect or unprotect services. Protection makes the service read-only in BUG's UI; it does not block API requests or changes in the Appear UI.

### MPEG encoders

- **Video profiles:** Assign a dedicated video profile to each encoder. BUG warns when a profile is shared because editing it affects every encoder assigned to it, including disabled encoders when they are next enabled.
- **Bitrate and latency:** BUG edits CBR bitrate; change CVBR in the Appear UI. A format or latency change can require a new bitrate. For AVC, **Ultra Low** does not improve latency over **Low**. Use the Appear UI to select new UHD formats or frame rates.
- **Audio:** BUG edits standard SDI audio pairs at normal or low latency. New entries start as PCM passthrough and require an unused SDI pair and PID. Encoding requires an audio profile. Use the Appear UI for custom mappings, backup audio, and IP audio.
- **Test generator:** In **Advanced** view, assign an existing **Test Profile**. Before clearing it, turn off **Test Enabled** and choose an **On Signal Loss** mode that does not use the test generator.
- **IP outputs:** If a **Codec Database Source** is set, the **Codec** picker fills in the IPv4 address and port for single-destination UDP and RTP outputs without FEC. Manual entry remains available. BUG can add outputs only for encoders with exactly one input service and lists outputs associated with the discovered SDI source. Manage other sources, multi-service or redundant-source outputs, non-DVB mappings, and unsupported transports in the Appear UI.

### MPEG decoders

The list shows SDI decoder services, not IP inputs. Disabling a decoder does not stop its IP input. **Codec** reports the detected incoming stream codec, while **Latency** comes from the assigned video profile. IP bitrate is measured total traffic, with separate A/B readings for seamless inputs.

- **Choose an input:** Select an existing supported IP input, an internal encoder source, or add a new external input. If you remove a source, choose a replacement before saving. New IP inputs default to the selected interface's IPv4 address and UDP port 5000. If BUG times out waiting for the new input's Auto First source, check the Appear UI before retrying: the input may already exist.
- **Edit an external UDP input:** BUG can change the label, seamless mode, buffer size, destination, port and FEC. Editing an input in place affects every service using it. BUG warns when it can identify shared use. It rejects duplicate destination address and port pairs, including on disabled inputs and either seamless path.
- **Replace an IP input:** BUG creates or links the replacement before removing the old input. It removes the old input only after checking that it is no longer in use. If the operation fails, check which input the decoder is using and whether either input remains on the device.
- **Audio:** Manage up to eight entries. BUG supports standard PCM channel modes, destinations, and available level and lip-sync adjustments. Use the Appear UI for manual PID selection, custom mappings and unsupported modes.
- **Output and profiles:** BUG can edit the output label, enabled state, signal-loss mode, test-generator override, reference clock and latency adjustment. **Advanced** view lets you assign existing video, colour and test profiles. Changing a shared profile affects all decoders using it. Use the Appear UI for custom profile copies, slot, SDI type and connector changes.

## Monitoring and troubleshooting

- Service alarms, including alarms associated with related IP inputs or outputs, appear in the service list and on its detail page. Chassis and unclassified alarms appear in global notifications.
- Encoder audio counts show `working / configured` based on audio failure flags, not on the presence of every selected SDI channel. Decoder counts show `incoming / configured`, comparing recognised incoming audio PIDs with configured entries.
- A critical connection status means no successful Appear X heartbeat has been recorded for 15 seconds. On MPEG encoder chassis, BUG separately reports a critical status if a complete encoder poll has not succeeded for 60 seconds. Encoder settings poll every 15 seconds, so changes made in the Appear UI may not appear immediately.
- If an existing decoder audio entry reports the wrong number of embedded channels after upgrading, remove and re-add the entry before saving.

JPEG-XS encoding and decoding are not supported. Available controls also depend on chassis hardware and the device configuration; use the Appear UI for unsupported settings.

## Testing

### Container tests

With Docker running, run `npm test` from [`container/`](./container). These tests mock the Appear API and persistence; no chassis or credentials are needed.

### Live device tests

From the repository root, run `npm run test:device -- appear-x` and enter the device address and credentials when prompted. The password is not saved. Default checks exercise chassis and alarm polling, encoder data and, where supported, decoder sources, profiles and status. They do not verify UI interactions, session refresh or full device compatibility.

**Run optional write checks only on services safe to interrupt.** Review the changes before confirming, and do not edit the selected service during the test. The tests read back changes and attempt to restore the original settings. If a test is interrupted or cannot verify restoration, check the device and restore the original settings manually.

- **Encoder:** Exercises service and profile settings, bitrate limits, and temporary audio entries. Editing a shared profile can affect other services.
- **Decoder:** Uses an existing SDI decoder to check service settings, one PCM audio level and switching between existing sources. It does not edit IP inputs or shared profiles.
- **IP output:** Adds, briefly enables and removes a temporary output when a suitable card, input service and D1 interface are available. The destination is `127.0.0.1:6000`; the device may reject it or send traffic. If cleanup fails, remove the temporary output manually.
