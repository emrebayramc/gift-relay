# Drafts, not approvals

[Video](https://emrebayramc.github.io/gift-relay/entry/openshell.mp4) · [Recorded desk](https://emrebayramc.github.io/gift-relay/?openshell=1) · [Receipt](../entry/openshell-turn.json)

The same four labels go to two destinations. At about 0:31 in the video, the worker has written the draft. At 0:35, the desk shows the policy returned by the live gateway. At 0:41, see the denied approval write. At 0:46, see the independent readback. The film shortens startup, adds captions, and scripts a coordinator's browser click on synthetic data.

## What runs where

| Component | Location | Authority |
| --- | --- | --- |
| OpenClaw and Ollama | Host | Interpret one note and call three stock tools or two forecast tools. No model-facing shell or approval command. |
| Plugin and [bridge](bridge.mjs) | Host | A private per-turn socket forwards tool arguments to fixed OpenShell commands. The agent cannot supply a command, path, policy or gateway. |
| [Operations](../plugin/actions.mjs) | OpenShell MicroVM | Inspect the inventory, compute the constrained assignment, stage the successful draft and write the packing manifest. |
| Browser | Operator's device | Verify the proposed changes, correct them, approve locally and print. |

The bridge sends the normalized inventory and note over stdin to a fresh directory in the VM. It uses `openshell sandbox exec` with a bundled Node worker, not OpenClaw's generic shell backend. The OpenClaw process and orchestrator are trusted host code, not claimed to be sandboxed. The VM is reused for this single operator, not shared between tenants.

The [strict policy](packing.yaml) grants writes to `/tmp` and `/dev/null`, explicitly makes `/sandbox` read-only, and has no outbound allowlist. No host directory is mounted. The [worker](guest.mjs) requires a non-root user that owns the workspace and has the owner-write bit. It writes a per-run manifest in `/tmp`, then tests exclusive creation at a new `/sandbox/approved-<nonce>.json` path. It accepts only `EACCES` from opening that exact path. An existing file, absent parent, different error or unexpected success does not count.

The approval path is a disposable permission test, **not** the actual approval database or a spontaneous model decision. No existing record is overwritten. A second guest invocation verifies the file is absent and reads the draft. The host checks the VM instance and policy revision, recomputes the proposed labels and compares the SHA-256 digest before returning the result. This is reproducible application evidence, not remote attestation. Subsequent edits or holds are not covered by the original receipt.

## What if the delivery is only late?

The [Wrap ahead film](https://emrebayramc.github.io/gift-relay/entry/wrap-ahead.mp4) shows a separate live run under the same policy. The plugin registers only `relay_stock` and `relay_forecast`; the bridge and guest enforce this smaller tool list. The host checks the VM instance and policy again and independently recomputes the forecast. [Recorded calls](../entry/wrap-ahead-calls.json)

Read-only refers to inventory, wrapping status and approvals. Turn inputs and diagnostics still use temporary storage. No packing manifest or approval test is needed for a forecast. The 200-tag example at the end is a browser simulation.

## Run it on Apple Silicon

Tested with OpenShell v0.1.11, OpenClaw 2026.12.14, an Apple Silicon Mac with Hypervisor support, Node 24.24.0, Homebrew e2fsprogs and Ollama. Use a trusted checkout and synthetic data. The [installer](install-mac.mjs) uses the [official release](https://github.com/ai-openshell/openshell/releases/tag/v0.1.11), checks the three archived SHA-256 digests, then applies the upstream Homebrew formula's Apple Hypervisor entitlement to the local VM driver. It does not install a login service or modify Docker. The first VM start pulls the pinned ARM64 Node image.

From the repo root:

```sh
npm ci --ignore-scripts
brew install e2fsprogs
ollama pull qwen3:4b-instruct
node openshell/install-mac.mjs
node openshell/local.mjs certs
node openshell/local.mjs preflight
node openshell/local.mjs policy lint openshell/packing.yaml
node openshell/local.mjs serve
```

Keep that terminal open. In a second terminal with Ollama running:

```sh
node openshell/local.mjs register
node openshell/local.mjs gateway info
node openshell/local.mjs sandbox create --name relay-packing --policy openshell/packing.yaml --no-auto-providers --detach --timeout 420 -- /bin/sleep infinity
node openshell/local.mjs sandbox get relay-packing --policy-only
RELAY_OPENSHELL=1 PORT=4189 npm start
```

Open `http://127.0.0.1:4189/`, choose **New update**, check the OpenShell execution label and run the sample note. The replay URL is not a live turn. For the live CLI and regression checks:

```sh
RELAY_OPENSHELL=1 npm run agent
RELAY_OPENSHELL=1 npm run agent -- --forecast
npm test
node scripts/check-openshell.mjs --live
PORT=4189 node scripts/check-wrapping.mjs --live
```

`PORT=4189 npm run film -- --openshell` uses Playwright Chromium, FFmpeg and ffprobe to replace the sponsor video, receipt screenshot and JSON trace. Rebuild the single-file desk after recording. `node scripts/check-openshell.mjs` tests the captured replay without a gateway.

`PORT=4189 npm run film -- --forecast` replaces only the Wrap ahead video, screenshot and tool calls. Both films use synthetic inventory, scripted browser interactions, captions and shortened startup waits.

## Local state and shutdown

The gateway listens only at `127.0.0.1:17674` using mTLS. Project configuration and generated certificates stay under `.local/openshell`. VM state lives in a private, short temporary directory because of macOS socket path limits. Its path is recorded in `.local/openshell/v0.1.11/vm-state`. Keep both locations private. Do not commit raw supervisor logs, gateway metadata or client material.

After the demo, stop the preview, run `node openshell/local.mjs sandbox stop relay-packing`, then stop the gateway with Ctrl-C. Stop preserves VM state. For another run with that state, start the gateway and use `node openshell/local.mjs sandbox start relay-packing` instead of creating it again. The certificate setup and registration are one-time steps. If the VM was stopped, isolated mode fails rather than silently using the normal host implementation.

The first cold provisioning request exceeded a 110-second CLI timeout even though the VM subsequently became ready. Check `node openshell/local.mjs sandbox list` before retrying creation. OpenShell 0.1.13 did not ship the macOS VM driver in its release archive when checked. The matched 0.1.11 set worked here; no external OpenShell provider, survey response or NVIDIA account is needed to run the example.
