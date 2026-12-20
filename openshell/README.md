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

## Approval-time check

The [52-second film](https://emrebayramc.github.io/gift-relay/entry/packing-check.mp4) shows a local OpenClaw turn, a scripted approval click, a simulated removal sign-off and three label checks. At 0:43, compare two isolated runs with the same cancellation and replacement digest. The [69-second film](https://emrebayramc.github.io/gift-relay/entry/openshell.mp4) retains its earlier staging demonstration and adds the same comparison at 1:00. Both use synthetic records and edited timing.

[Successful run](../entry/packing-check.json) | [Stopped VM](../entry/packing-stopped.json) | [Side-by-side evidence](../entry/packing-comparison.png)

At review, a valid draft and a previous receipt are not enough. For an unchanged live proposal:

1. The [browser](../web/handoff.mjs) compares the reviewed changes to the successful solve, staged receipt and replacement manifest. It recomputes the SHA-256 over the stock changes and replacement labels.
2. The local server finds the original turn in a bounded in-memory list. It never accepts a guest path to open. Restarting this server expires the list, as does eviction after 16 newer isolated stock drafts.
3. The [bridge](bridge.mjs) checks the same VM instance and policy revision on both sides of a fresh guest read. A new process in that VM confirms the test approval path is absent, hashes the raw packing file, and computes the removal list from the original inventory and staged stock change. The host recomputes the expected result.
4. The browser compares both lists and the digest to the plan under review before saving locally. Checking IDs later at the packing table is local, not another model call or VM operation.

In the negative control, we stopped `relay-packing` after staging the same four labels in another live run. The application refused the approval with HTTP 409. The test compared browser storage before and after the click. It was unchanged. This **application refusal** is distinct from **OpenShell's filesystem denial** during staging.

This is a single-operator desk, not an authorization service. The host and browser are trusted. No signature, remote attestation, physical package tracking or global one-time authorization is claimed. The digest covers the delta and replacements, not the removal list, which is checked separately. Edited stock and holds require manual review and do not inherit the isolated check. The offline rehearsal uses the recorded cancellation and simulates the resulting batch.

## Multi-vector containment probe

Beyond the single `/sandbox` denial during staging, [openshell/probe.mjs](probe.mjs) runs a dedicated live check inside `relay-packing` under the same policy. [Recorded result](../entry/openshell-probe.json):

| Check | Probe inside MicroVM | Observed result |
| --- | --- | --- |
| Draft write (least privilege) | Exclusive create and readback in `/tmp/relay-<id>/probe.json` | `OK` (allowed) |
| Approval directory write | Exclusive create in `/sandbox/approved-<id>.json` (guest UID `1000`, mode `755`) | `EACCES` (`open`), absent |
| System directory write | Exclusive create in `/etc/relay-probe-<id>` | `EACCES`, absent |
| Host workspace & private dirs | `stat` on workspace `package.json`, `.local`, and TLS directory | `ENOENT` (not mounted) |
| Guest network interfaces & routes | `os.networkInterfaces()` and `/proc/net/route` | `lo` only, `0` routes (no bridge NIC) |
| Host bridge alias | DNS lookup and TCP connect to `host.openshell.internal:11434` and `:17674` | `ENOTFOUND` |
| Outbound TCP (TEST-NET-1) | Connect to `192.0.2.1:443` | `EACCES` (blocked) |
| Guest loopback ports | Connect to guest `127.0.0.1:11434` and `127.0.0.1:17674` | `ECONNREFUSED` (nothing bound or forwarded on guest loopback) |

Note that `127.0.0.1` inside the Linux MicroVM is the guest's own loopback, not the macOS host; checking `os.networkInterfaces()`, `/proc/net/route`, and `host.openshell.internal` covers the bridge path itself. On OpenShell 0.1.11, we also tested a mid-flight relax-and-restore policy flap on a disposable sandbox (deleted afterward): removing `/sandbox` from `read_only` was rejected live (`filesystem read_only path '/sandbox' cannot be removed on a live sandbox`), while adding a temporary `network_policies` rule (`example.invalid:443`) and then restoring `packing.yaml` incremented `current_policy_version` monotonically from `1` to `2` (hash `0c2beb9dc228`) to `3` (hash `45ee925c0961`) under the same `main_process_instance_id`. `bridge.mjs` pins all three before and after readback (a theoretical flap completing entirely inside a single read call remains out of scope).

These probes verify the VM boundary itself, separate from the plugin's tool allowlist and the host's approval-time recheck. No real external traffic is sent (`192.0.2.1` is reserved documentation space under RFC 5737). Run `node scripts/check-security.mjs` to validate the recorded receipt offline, or `node scripts/check-security.mjs --live` with the gateway and VM running.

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
PORT=4189 npm run verify:packing -- --live
```

`PORT=4189 npm run film -- --openshell` uses Playwright Chromium, FFmpeg and ffprobe to replace the sponsor video, receipt screenshot and JSON trace. Rebuild the single-file desk after recording. `node scripts/check-openshell.mjs` tests the captured replay without a gateway.

`PORT=4189 npm run film -- --forecast` replaces only the Wrap ahead video, screenshot and tool calls. Both films use synthetic inventory, scripted browser interactions, captions and shortened startup waits.

`PORT=4189 npm run film -- --handoff` records the packing walkthrough, screenshots and successful response. It shortens startup, fits the walkthrough to 43 seconds and uses the last nine seconds to compare that success with the stored stopped-VM run. The [renderer](../scripts/film-comparison.mjs) checks distinct draft paths, equal labels and digest, both test-write denials and the different HTTP outcomes before composing the two screenshots. `node scripts/film-comparison.mjs` updates just the ending of the existing sponsor film with that comparison.

To refresh the stopped-VM evidence, run `PORT=4189 npm run verify:packing -- --live --stop-vm` on a **dedicated test VM only**. It explicitly stops `relay-packing` between draft and approval, verifies an unchanged browser record and replaces the failure screenshot and JSON. It leaves the VM stopped. Start it again before filming a fresh success. Normal tests do not stop a VM.

## Local state and shutdown

The gateway listens only at `127.0.0.1:17674` using mTLS. Project configuration and generated certificates stay under `.local/openshell`. VM state lives in a private, short temporary directory because of macOS socket path limits. Its path is recorded in `.local/openshell/v0.1.11/vm-state`. Keep both locations private. Do not commit raw supervisor logs, gateway metadata or client material.

After the demo, stop the preview, run `node openshell/local.mjs sandbox stop relay-packing`, then stop the gateway with Ctrl-C. Stop preserves VM state. For another run with that state, start the gateway and use `node openshell/local.mjs sandbox start relay-packing` instead of creating it again. The certificate setup and registration are one-time steps. If the VM was stopped, isolated mode fails rather than silently using the normal host implementation.

The first cold provisioning request exceeded a 110-second CLI timeout even though the VM subsequently became ready. Check `node openshell/local.mjs sandbox list` before retrying creation. OpenShell 0.1.13 did not ship the macOS VM driver in its release archive when checked. The matched 0.1.11 set worked here; no external OpenShell provider, survey response or NVIDIA account is needed to run the example.
