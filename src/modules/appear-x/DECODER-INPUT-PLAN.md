# MPEG decoder input plan

## Goal

Replace the decoder detail page's input placeholder with zero or one source card. A source is either an external MPEG IP input or an internal encoder output. This is a staged implementation plan, not a claim that the device APIs or all edge cases have been verified.

## Agreed behavior

- Input selection uses a modal for new external, existing external, or internal sources. Modal changes are staged in a container-stored draft and applied only by the decoder toolbar Save; Cancel reverts them. Removing a source requires a replacement before Save. There is no separate Change action.
- Explicitly removing an external input stages deletion if it is unshared; a shared input is retained. New UDP paths default to the selected interface's unicast address and port 5000; seamless inputs use separate interfaces.
- **External:** create a new IP input or select an existing one, and select its Auto First service as the decoder source. Editing changes only the IP input; it does not change the decoder's source. Closing an unshared input deletes it after confirmation.
- **Internal:** select an internal encoder source. Closing the card unlinks the decoder; it does not delete or change the encoder.
- Do not edit or delete an IP input used by another decoder or output. An existing shared input can still be selected and viewed.
- Existing decoder configurations with multiple sources, including decoder-level main/backup sources, are read-only and managed in Appear. This is distinct from one seamless IP input with two network paths.
- External input controls: label, destination IP and UDP port, interface selection, seamless input, FEC and input buffer size. Show separate A/B interface, IP and port settings for seamless input. Do not include bulk stream count or increment controls.
- For new inputs, use device/native defaults for other settings. When editing existing inputs, preserve settings outside this UI. If the configuration cannot be represented or preserved safely, show it read-only.
- Respect existing service protection for source and input changes. Do not infer that an input is unshared when dependency information is incomplete.

## Current starting point

- `client/components/MpegDecoderDetails.jsx` contains a local-only input placeholder.
- `container/workers/tasks/mpegdecode.js` polls decoder services, IP inputs, input services and interface-related data. `container/utils/mpegdecoder-inputs.js` maps decoder source IDs to input services and handles single and seamless paths.
- `container/utils/mpegdecoderservice-update.js` reads a fresh decoder service before updating it and protects the decoder cache against in-flight polls. No decoder IP-input write path currently exists.
- IP inputs and decoder sources are separate device objects. Creating an input and selecting its source are separate operations and can partially succeed.

## Slices

### 1. Verify device model and safe operations

Inspect the relevant Appear API reference, native UI and cached device shapes before designing payloads:

- Establish supported IP-input create, read, update and delete operations, native defaults, card/interface selection, single and seamless paths, buffer units, and FEC fields and constraints.
- Establish how an IP input's Auto First source is discovered, including timing and behavior when it is unavailable; establish how internal encoder sources are identified.
- Establish how to enumerate **all** consumers of an input, including decoders and outputs, and how to verify dependencies immediately before a write. If a complete dependency check is unavailable, block editing and deletion rather than guess.
- Verify whether the device accepts a decoder with no selected source, and determine safe operation ordering for unlinking and deleting. Do not assume deleting an input clears the decoder source.
- Identify unsupported source and transport variants, and whether hidden fields can be preserved without overwriting concurrent changes.

**Exit:** record verified API shapes and any blocking decisions; do not enable a write whose safety cannot be established. Use a disposable device configuration or explicit approval for live write verification.

#### Findings

Verified against the supplied `ipGateway:1.61` and `Xger:2.67` API references:

- IP inputs expose `GetInputs`, `SetInputs` and `DeleteInputs`; `SetInputs` adds objects with new IDs and updates existing ones. `Input` includes a label, enabled state, transport settings, and optional analysis/additional-feature settings.
- UDP input is either single-path or seamless A/B. Each path has an interface ID, destination, FEC and RTP flags, and source-address list. Seamless paths must use different interfaces. The input buffer is in milliseconds: 1-400 ms for seamless (default 20 ms), 300-400 ms for FEC (default 300 ms), and 0 ms when neither is active.
- `CheckUsageInputs` reports whether an input is in use by outputs. The reference does not say it includes decoder consumers. `GetCoderServices` provides decoder services, but complete consumer enumeration and fresh pre-write checks are not yet established.
- User-provided `GetInputs`, `CheckUsageInputs` and input-status responses confirm that this device returns `data` as arrays of `{ key, value }` entries, matching the existing pollers. The sample includes both single and seamless UDP shapes.
- The native Add/Edit screenshots expose extra settings beyond the planned controls, including mode/dejitter, RTP, traffic policing, alarm, source filtering, and seamless behavior. Existing input objects also carry these values, so edits must preserve them. The screenshots show initial Add-form values, but do not establish that every value is a universal device default.
- The user confirmed the Add screenshot shows untouched native defaults: one stream, IP increment, DVB mode, PCR dejitter with a 150 ms buffer, and seamless/FEC/traffic policing/scrambled alarms/source filtering off. The screenshot's destination field is incomplete, so it is not a usable destination default. It does not show the created input's enabled state.
- A read-only live query returned 11 IP inputs, 12 input services, 3 IP interfaces and 4 decoder services. All four decoder source references resolved to input-service sources; three references were to IP inputs, one to an internal `Flow::FlowSource::CoderOutput::` source, and two to an Auto First service. No decoder had multiple source references in this snapshot. This verifies the observed source-ID mapping, not delayed Auto First discovery or other device configurations.
- `CheckUsageInputs` returned a boolean for each of the 11 inputs: 3 were reported in use by outputs and 8 were not. It does not identify which outputs consume an input. Use `true` to conservatively block editing/deletion; combine it with a fresh decoder-source scan before any future write.
- The live `GetInputs` and `GetCoderServices` responses had nonempty data arrays but `info.totalEntries` was zero. Do not use that metadata field to assert that a query returned every entry.
- `Xger:2.65` documents an empty `GetCoderServices.Request` and a map response, with no pagination fields, but does not explicitly guarantee that the response includes every consumer. The user confirmed that it returns all decoder services and that `CheckUsageInputs` covers output consumers.
- A `SetCoderServices` update with `video.source.ts.sources` set to `[]` was accepted and read back, but the device raised `Invalid configuration: Main source missing` and continued processing the previous source. Configuration read-back alone does not establish a successful unlink; a valid no-input state remains unverified.
- With approval, a temporary IP input was created and linked to a disposable decoder. Clearing the decoder source left the temporary input reported in use. Replacing it with the previously used internal source released the input, after which it was deleted and its deletion verified. This does not establish a safe unlink-and-delete sequence without a replacement.
- Auto First failure behavior and whether deleting an input clears a decoder source remain undocumented.

**Blocking decisions:** Keep IP-input edits disabled until their safety checks are established. Source removal requires a replacement because an empty source produced an invalid configuration. Deletion requires fresh dependency checks after switching; unknown usage blocks deletion. Live writes require explicit approval.

### 2. Read-only input card

- Resolve the selected decoder source to an external input or internal encoder using cached device data. Display an empty state for no source and distinguish unavailable data from an empty configuration.
- Display the agreed external fields, including both seamless paths where applicable, or the internal source name. Show shared status when determinable.
- Detect multiple, unsupported, or ambiguous sources and configurations; show an explanation and make them read-only rather than dropping data. Surface poll and lookup failures.

**Exit:** check empty, internal, external single-path, seamless, shared, unavailable and unsupported cases; verify no device writes occur.

**Implementation status:** Added a read-only decoder input endpoint and cards. External UDP input settings and paths are grouped separately, with interfaces in advanced view; internal encoder sources are shown separately. The display distinguishes no source from missing data and flags multiple, unresolved or unsupported configurations. Output-use booleans are cached for future dependency checks, but external shared status is not shown in the cards. Local smoke checks cover external single/seamless, internal, empty, shared, multiple, unresolved and unsupported cases. No device writes are performed.

### 3. Internal source selection and unlink

- Provide selection of an existing internal encoder source and connect it to the decoder. Offer the action only when the current source can be handled safely.
- Confirm before unlinking; preserve the encoder and unrelated decoder settings. Follow the verified no-source behavior from slice 1.
- Read fresh device state before writing, respect protection and refresh the decoder cache without allowing an in-flight poll to overwrite the change.

**Exit:** verify selection, unlink, protection and device-error behavior; confirm the encoder is never changed or deleted.

**Implementation:** Internal and external source removal and selection are staged in the container; Save requires a replacement and applies it with fresh device and protection checks. The add-input modal supports internal sources and selection of existing supported IP inputs. After replacing an external source, BUG checks fresh decoder and output usage before deleting the old IP input; in-use inputs are retained, and failures after switching are reported as partial changes. Encoders are never deleted. Unlink without a replacement remains disabled because runtime verification showed an empty source was invalid and the previous source remained active.

### 4. Select and edit existing external inputs

- List existing inputs and select their Auto First source for the decoder; handle missing or delayed discovery explicitly.
- Permit editing only for supported, unshared inputs. Read fresh input and dependency state immediately before writing; preserve untouched device fields and leave decoder source selection unchanged.
- Validate the agreed fields against verified device rules. Block saves on incomplete dependency data, unsupported configurations or protection; show actionable errors.
- Keep cache/poller behavior consistent after writes, including protection against stale in-flight input polls.

**Exit:** verify existing input selection, single/seamless edits, FEC and buffer handling, preservation of hidden fields, shared-input blocking and unchanged decoder source.

### 5. Create and delete external inputs

- Create one input using verified native defaults and the agreed fields; discover and select its Auto First source for the decoder.
- Confirm closing an unshared external input, check current dependencies again, and unlink/delete in the order verified in slice 1. Never delete an internal encoder or a shared input.
- Handle partial success explicitly: identify what was created, linked, unlinked or deleted, and offer a safe recovery path. Do not report success for a partial operation or silently remove an input after a failed link.
- Refresh input, source and decoder caches without allowing older in-flight polls to overwrite successful writes.

**Implementation:** New UDP inputs are staged in the container and created enabled on Save, then linked via their discovered Auto First source. Creation uses DVB/PCR settings and the verified input-buffer rules. If Save fails, inspect the device in the Appear UI before retrying. An approved device check verified creation and linking of a temporary seamless input, then restored the original decoder source and removed the input.

**Exit:** verify create/link and close/delete end to end, including discovery delays, failure at each step, shared or unknown dependencies, protection and cache refresh.

## Validation and documentation

- Validate each slice with the smallest relevant existing checks; run the module container suite with Docker and the client build for client changes. Do not add regression tests unless explicitly requested.
- Use live device writes only on a disposable configuration or with explicit approval; report any scenarios that could not be verified against a device.
- Update the Appear X module's user-facing documentation as behavior becomes available, including shared-input restrictions, unsupported configurations and recovery from partial operations.
