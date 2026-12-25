# Sam's Knowledge Trees — notes for agents

Live page: https://vinchiu-dev.github.io/sams-chinese-quest/knowledge-trees/

## Files

- `data.json` — canonical tree structure, default statuses, and this week's trunk-focus priorities (`weeklyFocus.priorities`). Edit this to add/rename nodes or change the weekly focus. Status ids: `not_started`, `growing`, `solid`.
- `index.html` — visual mind-map page. Each subject is drawn as a tree: trunk base → trunk (foundations) → major branches → twigs (skills and curiosity readings). Two layouts: "Mind map →" (left-to-right, default) and "Growing up ↑" (bottom-up). Pan, pinch/scroll zoom, and Fit controls.

## Where check-offs live

Vin's check-offs are saved in the browser (`localStorage` keys `samquest_kt_status_v2` and legacy `samquest_kt_status`).

On a device that has Sam's Quest sync set up (the same device token the app stores as `samquest_gh_token`), the page also syncs check-offs to **`trees-status.json` on the `progress` branch**. It never writes `progress.json`.

Read them with:

    GET /repos/vinchiu-dev/sams-chinese-quest/contents/trees-status.json?ref=progress

Shape:

```json
{
  "version": 1,
  "updatedAt": "ISO time",
  "statuses": {
    "math-make10": { "s": "growing", "t": 1798161055539, "title": "Make-10 & fact-family automaticity", "tree": "math" }
  }
}
```

`s` is the status, `t` is the millisecond timestamp of the last change. For each node, the newest `t` wins when devices merge. A node missing from the file uses its `defaultStatus` in `data.json`.

## Checking off a node as an agent

Preferred: update that node's `defaultStatus` in `data.json` on `main` only when Vin confirms a lasting change, because a newer check-off in `trees-status.json` overrides the default on synced devices.

To record a check-off that shows up on Vin's synced devices right away, update `trees-status.json` on the `progress` branch: set `statuses[nodeId] = { "s": "solid", "t": <Date.now()> }`, keep every other entry, and include the current file `sha` in the PUT. If the file does not exist yet, create it without a `sha`.

Node ids are stable; do not rename them, because check-offs are keyed by id.
