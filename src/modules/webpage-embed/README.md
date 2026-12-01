# Embedded Web Page

## Overview

The Embedded Web Page module displays a web page within a BUG panel. It is a client-only module and does not require a module container.

## Configuration

| Field             | Default     | Description                                 |
| ----------------- | ----------- | ------------------------------------------- |
| `title`           | `""`        | Panel title.                                |
| `description`     | `""`        | Optional panel description.                 |
| `url`             | `""`        | URL of the page to embed.                   |
| `backgroundColor` | `"#FFFFFF"` | Background colour behind the embedded page. |

Use the background colour picker in the panel configuration to choose a colour, then save the changes. Existing panels without a background colour use white.

The background colour is visible only where the embedded page is transparent. A page with its own opaque background keeps that background.

## Toolbar Actions

Use **Reload** to reload the embedded page.

## Troubleshooting

Some websites prevent embedding using their security policies. In that case, the page must allow framing by BUG before it can be displayed.
