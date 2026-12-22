# Appear X

## Overview

This module provides an interface to control multiple encode or decode channels on an Appear X chassis.

The Appear UI can be fiddly to use, and difficult to adjust quickly. With this module you can easily change bitrate, colour space, audio channels, and latency with a couple of clicks.

![Screenshot](./assets/screenshot.png)

## Panel Settings

**Default QoS (DSCP)** sets the initial DSCP value for new encoder IP outputs created in BUG. Choose a value from 0 to 63; the default is 26. Changing the setting does not modify existing outputs.

Set **Codec Database Source** to a Codec API Poller panel (such as Codex) to enable the **Codec** picker on single-destination UDP and RTP MPEG encoder outputs without FEC. The picker lists IPv4 destinations for the selected transport. Selecting a codec stages only the destination address and port; choose **Save** to apply or **Cancel** to discard. Manual entry remains available.

When you edit the address, BUG checks whether it can reach TCP port 443. Editing the username or password checks whether the entered credentials can log in to the Appear X API. Neither check saves settings or verifies write permissions.

## API Versions

Appear maintains backwards compatibility between API versions. Ensure your device provides at least the following API package versions:

| Package                     | Minimum version |
| --------------------------- | --------------- |
| Xger (H.264/H.265 encoding) | 2.65            |
| hipTsEnc                    | 1.14            |
| hipTsDec                    | 1.10            |
| ipGateway                   | 1.56            |
| mmi                         | 5.1             |
| sdi                         | 1.28            |

These are API package versions, not firmware version numbers. Device tests do not establish full compatibility; see their limitations below.

## Container Tests

With Docker running, run `npm test` from `src/modules/appear-x/container`. These tests mock the Appear API and persistence, so they do not require a chassis or credentials. They cover encoder services and decoder input, audio and output changes, including conflicts and failed device readback.

## Device Tests

Run `npm run test:device -- appear-x` and enter the device address, username and password when prompted. The password is not saved; the session token is passed to the tests through the Jest process environment. The Appear API client accepts unverified HTTPS certificates, so use a trusted network.

These read-only checks request chassis information, chassis settings and active alarms using MMI 5.1; IP interfaces and outputs using ipGateway 1.56; and encoder profiles, services and status using Xger 2.65. They also request board 4.0 input services using the worker's existing board endpoint, which has not yet been verified on a device.

The tests exercise the chassis, alarm, encoder-status and encoder workers and their consumers with device data. Jest reports individual checks and skips variants absent from the chassis. Encoder edit and save checks use mocked writes and persistence, including read-only output protection checks when applicable; those checks deliberately log expected save errors. UI interactions and session refresh are not tested. Passing checks do not prove full BUG compatibility.

On decoder-capable chassis, read-only checks exercise decoder polling and the BUG service views, including SDI output, assigned profiles, input source resolution, single and seamless IP inputs, and available video and audio status.

Decoder writes require separate confirmation after selecting an SDI decoder and reviewing the exact changes. The tests temporarily change its name and enabled state and, when supported, its output latency adjustment, one embedded PCM audio entry's level and its source selection. The source test switches between existing sources; no IP inputs or shared profiles are changed. Each setting is read back, restored and checked again before proceeding. These tests can interrupt video and audio. Choose only a decoder safe to modify, and do not edit it concurrently. If restoration cannot be verified, further decoder writes stop; check the decoder and restore the displayed original setting manually.

The optional encoder write checks use an existing SDI encoder service with valid video. They temporarily change its name, enabled state, video and colour profiles when alternatives are available, and available signal-loss settings. They also test video profile settings and the minimum and maximum permitted CBR bitrates. Audio checks add and remove a temporary audio entry, testing the source codecs, embedded channel pairs, Dolby E programs and available audio profiles exposed by BUG. Audio checks are skipped when the service cannot safely add an entry; encoding options require an audio profile. Each change is read back, then the tests attempt to restore and verify the original value. The current write check is shown as it starts; Jest reports individual results after the write suite finishes. Signal-loss checks verify configuration only; they do not simulate loss of video. Changes to a shared video profile affect every service using it, and these writes can interrupt video and audio; do not choose a service that cannot safely be changed. If the test is interrupted or the device becomes unavailable, restoration cannot be guaranteed: check the service and restore its original settings manually. Do not edit the selected service or its video profile concurrently.

Output checks add and remove a temporary output when one input service, an IP output card and a D1 interface are available. They exercise UDP, RTP, selected FEC combinations, single and cloned outputs, available interfaces, and numeric limits. The output is briefly enabled to `127.0.0.1:6000`; the device may reject this loopback address or send traffic. If interrupted or removal fails, check and remove the temporary output manually. Do not edit it concurrently.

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

Active alarms associated with a displayed encoder or decoder, including its related IP inputs or outputs,
appear in that row's status column. Alarms for known services that are not displayed are hidden; chassis
and unclassified alarms remain in the global notifications. The ignored-alarm setting applies to both.
The encoder and decoder detail pages show the same active notifications below their status blocks.
Critical, major and warning notifications are orange, and notices and events are blue.
The bar's colour follows the selected message; the badges show all active severity counts.
Use the arrows to navigate between messages.
Protected services show a separate notice on both detail pages, outside the alarm counts and rotation.
Unprotect the service from the service list to edit it.
Without alarms, the status column shows green when the service's video, audio and alignment are healthy,
and red otherwise, following the Appear service status display.

---

## Capabilities

This module follows BUG’s standard capabilities model. For more information, see [BUG Capabilities Documentation]({DOCS_BASEURL}pages/development/capabilities.html).

| Type         | List       |
| ------------ | ---------- |
| **Exposes**  | None       |
| **Consumes** | `codec-db` |

---

## Device Configuration

- we recommend adding a specific 'BUG' user with write (but not admin) privileges
- The Appear X module requires a dedicated video profile for each encoder service. A **Shared video profile** warning appears in the encoder list and details when two or more encoders are assigned the same profile. Editing a shared profile affects every encoder assigned to it, including disabled encoders when they are next enabled.
- CBR video bitrate can be changed in BUG. CVBR average bitrate is displayed, but bitrate changes must be made in the Appear UI.
- Encoder and decoder slot and port are separated by a secondary-coloured dot. Encoder output addresses are shown beside aligned, bold blue chassis interface names, with IP addresses and ports aligned in separate columns.
- In the encoder list, select the colour profile beneath the colour depth to change or remove the profile assigned to that service. Profiles must already exist on the device.
- The decoder Color column shows detected input bit depth and chroma sampling, not video profile settings. Select the colour profile beneath it to change or remove the decoder's profile. Profiles must already exist on the device; support for assigning them may vary.
- Select decoder latency to change its video profile. The change affects every decoder using that profile; custom profile copies must be edited in the Appear UI. The device may reject unsupported latency settings.
- Encoder and decoder Resolution columns show detected input and output video formats beside blue input/output arrow icons. Encoders show a short input mode such as `1080i25` and full output resolution such as `1920x1080i25`; decoders show full input resolution and a short output mode. Interlaced rates are frames per second, not fields per second. If neither format is available, the cell is blank, including the icons. If only one format is available, the other displays `Unavailable`. Configured profiles, including Follow Input settings, are not used as a fallback.
- Video bitrate limits depend on the profile's codec, resolution, scan, latency, GOP and HEVC tier. Unsupported configurations must be adjusted in the Appear UI. Changing format or latency may require adjusting bitrate before saving; BUG does not silently change it.
- For AVC encoding, **Ultra Low** does not reduce latency compared with **Low**. BUG shows this warning below the encoder's Latency selector.
- Hardware capabilities cannot yet be reliably determined. Full UHD support is planned for the future; select new UHD formats and UHD frame rates in the Appear UI. Existing UHD formats remain visible in BUG. Other video options may be rejected by the device if the hardware does not support them.
- Protecting a service makes its BUG controls read-only. This is a UI safeguard only; API requests and the Appear UI can still change it.
- Unsaved encoder or decoder changes appear as a warning in the service list and on its detail page. The warning clears on refresh after the draft is saved or cancelled. It does not count as a chassis alarm.
- BUG adds audio as PCM passthrough using an unused SDI channel pair and a PID distinct from the service's video, PCR, PMT and audio PIDs. If these PIDs are unavailable, add audio in the Appear UI. Selecting an encoding source requires an audio profile; BUG uses the current profile or the first available one.
- BUG edits standard SDI audio pairs at normal or low latency. Custom mappings, backup audio, IP audio and other unsupported configurations are read-only; manage them in the Appear UI. Available codec and profile combinations also depend on device hardware.
- In the encoder detail page's Advanced view, select an existing **Test Profile** and save the assignment. To clear it, turn off **Test Enabled** and choose a different **On Signal Loss** mode first. No profile is required when the test generator is not in use. **Test Enabled** controls the encoder's test generator override, not the profile's enabled setting.
- Encoder Save and Cancel are unavailable while edits are being staged or while another draft action is running. Save writes only changed encoder settings, profiles and IP outputs. BUG checks edited items against its latest poll; device changes made after that poll can still conflict. Pending encoder edits are discarded when the worker restarts.
- The MPEG Decoders tab shows one row per valid SDI decoder service, including internal sources and decoders whose IP input cannot be identified. Name, status, slot/port, video and audio details, and thumbnail belong to that decoder. Select the name to rename the decoder; a non-blank name is required. The Source column shows the selected source name and its parent on separate lines when available, including Auto First selections. The switch enables or disables the decoder, not its IP input; the input may continue receiving traffic and reporting alarms. Decoders sharing an IP input have separate rows with the same input addresses and bitrates. Codec shows the detected incoming stream codec and is blank without valid input video status; it does not fall back to the output profile. Latency comes from the decoder's video profile. The Input and Bitrate columns use aligned, bold blue chassis interface names. Bitrates are measured rates to two decimal places in Mb/s or Gb/s, including separate A/B rates for seamless inputs. Bitrate interface labels are hidden when all configured paths have zero or unavailable rates. If any path has a displayed rate, all configured path labels remain visible, with zero or unavailable rates left blank. Input address labels are unaffected. Internal coder-output sources display `Internal` instead of an address, with no IP bitrate. Thumbnails are shown for enabled decoders where available.
- Decoder Audio shows `incoming / configured`: distinct recognised audio PIDs in the active input and configured audio entries, excluding backups. Unused streams do not cause a warning; audio processing failures still do. Counts display `Unavailable` when input component status is missing. Stereo counts as one stream or entry.
- Decoder input, audio and output changes share Save/Cancel. The Save button turns orange when changes are pending and can be saved. Saving applies input, then audio, then output. If a later step fails, earlier changes may already be saved. Check the device before retrying an unverified write. Pending decoder changes are discarded when the worker restarts.
- On the decoder detail page, Output can change the enabled state, label, signal-loss mode, test-generator override, reference clock mode and latency adjustment. Advanced view also lets you assign existing video, colour and test generator profiles; it does not edit the profile definitions. A test profile is required for test-generator signal loss or override. Protected services, custom profile copies and unsupported output settings remain read-only. Slot, SDI type and connector changes must be made in the Appear UI.
- Decoder audio entries can be added, removed and edited through Save/Cancel, up to eight entries. New entries use stereo PCM and an unused embedded output pair. Standard PCM entries support channel mode and embedded destination changes; level and lip-sync adjustments are visible when enabled or in advanced view. Changing channel mode keeps the current destination if possible, otherwise it selects the first compatible free destination. Custom mappings and unsupported modes remain read-only. Lip-sync limits depend on the decoder video latency; level adjustment is unavailable for passthrough. If available destinations or latency cannot be determined, use the Appear UI. Hardware capabilities may limit the available modes. Manual PID selection remains managed in the Appear UI. Audio changes made there while a BUG draft is pending must be resolved before saving.
- The decoder detail page displays its input, audio and output using cached device data. For external UDP inputs, the label, seamless setting, buffer size, destination, port and FEC settings are editable and staged through the toolbar Save/Cancel flow. Saving edits updates the existing IP input in place and affects any other services using it. BUG uses cached input settings, so concurrent changes in the Appear UI may be overwritten. In advanced view, path A can use an enabled D1 or D3 interface and path B an enabled D2 or D4 interface; choices require a valid IPv4 address and are limited to the same IP input card. An unprotected decoder with no source shows an add button to create an IP input, select an internal encoder source or select an existing supported, enabled IP input with an available Auto First service. New inputs default to the enabled D1 or D3 interface's assigned address and UDP port 5000. The IP input list indicates known or unknown usage; inputs can be selected even when in use. Removing an input and selecting a replacement stages the change; the toolbar Save applies it and Cancel reverts it. A replacement is required before saving: an empty source can be invalid and the device may continue using its previous source. Creating an input and linking it are separate operations. If Save fails, the new IP input may already exist or be linked; check the Appear UI before retrying. After replacing an external input, BUG deletes the old input only if fresh checks show it is no longer in use; an input still in use is retained. If those checks or deletion fail, the decoder may already have changed: check the device before cancelling the pending draft. Empty, unavailable, multiple, unresolved and unsupported sources are distinguished. Manage unsupported configurations in the Appear UI. Output slot, connector and profile selections are visible in advanced view. Dolby decoding details and S302M payload controls are not shown. A warning is shown when automatic PID selection is disabled or its status is unavailable; manage manual PID selection and other changes in the Appear UI. Video profile detail controls remain placeholders.
- The add-input dialog has External and Internal tabs. Select Add new under External to stage a new input, then edit its settings on the decoder page before saving. Decoder IP input FEC is controlled by one switch for both paths. Enabling seamless input copies port A to port B. The interface selector is visible in advanced view. Use the undo icon beside a destination address to fill in the selected interface's IP address.
- When saving a new or edited UDP input, BUG rejects destination address and port pairs already used by another UDP input, including disabled inputs and either seamless path. The check reads all input cards before writing; changes made concurrently outside this BUG module may still race with it.
- When creating a decoder IP input, BUG shows progress while it waits up to 60 seconds for the device's Auto First source. If creation times out, check the Appear UI before retrying; the new input may already exist.
- The decoder input card warns when available device data shows that its IP input is shared with another service or output. Usage is not always known.
- The decoder detail page shows measured total IP input bitrate, not video-only bitrate, with separate A/B values for seamless inputs.
- The decoder row menu provides details, rename, enable/disable and protection actions. Protection disables the decoder's inline editing controls until it is unprotected.
- Encoder Audio uses the same `working / configured` audio-entry counts, with warning colouring only when configured exceeds working. Like Appear's UI, it uses encode/decode failure flags, not active embedded SDI channel counts; it does not guarantee every selected SDI channel is present.
- The encoder detail page's Audio block uses the same counts and warning condition as the encoder list.
- Disabled encoders and decoders show audio counts in grey without warning colouring.

## Status Checks

The status endpoint checks for fresh chassis data and a connection heartbeat. The worker refreshes its Appear X API session every 5 seconds and records a heartbeat after a successful refresh. If no successful heartbeat is recorded for 15 seconds, the module reports a critical status.

For chassis with MPEG encoders, the module also reports a critical status if no complete encoder data poll has succeeded in 60 seconds. This check is separate from the connection heartbeat.
Encoder configuration is polled every 15 seconds, so changes made in the Appear UI may take longer to appear in BUG.

---

## Troubleshooting

- If a previously added decoder audio entry reports the wrong number of embedded channels, update the module, then remove and re-add the entry before saving.
- Encoder saves update the service, profiles and outputs separately. If a save fails, some changes may already be applied; check the device state before retrying. Pending changes are retained unless clearing them was already attempted.

---

## Known Limitations

- This module is still in development.
- BUG can add outputs only when an encoder has exactly one input service. Multi-service, redundant-source, non-DVB mapping and unsupported transport configurations are read-only; manage them in the Appear UI.
- Output discovery uses the SDI connector's input service and only shows outputs referencing its discovered source IDs. Other outputs may exist. For other inputs, or when that input service is unavailable, BUG cannot list or change associated outputs; manage them in the Appear UI. SDI thumbnails and input status are not available for other inputs.
- Other MPEG decoder controls are not yet available. Paired-output thumbnails use the first connector and need verification with live video. JPEG-XS encode and decode are planned for the future.
- The API is very fussy. Some specific combinations of settings can cause unpredictable results. Please report any issues via Github.
