---
title: "One donor cancelled. OpenClaw found four swaps that saved a wish."
published: false
tags: openclawchallenge, javascript, ai, algorithms
cover_image: https://raw.githubusercontent.com/emrebayramc/gift-relay/main/entry/cover.png
---

*This is a submission for the [OpenClaw Challenge: Round 2](https://dev.to/challenges/openclaw-2026-12-16).*

## What it does

> The telescope donor just cancelled. The paint set is still coming. Can we cover everyone?

There's a spare kite on the table. The kid who wanted a telescope didn't ask for a kite.

That's the problem I built **Gift Relay** to solve. At a holiday drive, volunteers need to know which gifts can move, which packages to leave alone, and which labels to print again. The easy mistake is to look only at the wish list in front of you.

**[Watch the 62-second demo](https://emrebayramc.github.io/gift-relay/entry/gift-relay.mp4)** | **[Try the matching desk](https://emrebayramc.github.io/gift-relay/)** | **[GitHub](https://github.com/emrebayramc/gift-relay)**

Here's what happened in my fictional twelve-tag drive. Read it from the spare gift back to the cancelled one:

| Tag | Give this instead | Which frees up... |
| --- | --- | --- |
| T04 | The spare kite | The ukulele |
| T03 | The ukulele | The paint set |
| T02 | The paint set | The instant camera |
| T01 | The instant camera | No replacement telescope needed |

Every substitute was on that tag's wish list. Four labels changed. All four wrapped presents stayed wrapped.

## How it works

My favorite moment in the demo is when the model gets it wrong.

OpenClaw reads the note, calls `relay_stock`, and looks up the inventory. It interprets "still coming" as a **return**. But the paint set was never missing. The plugin rejects the change. The agent tries to stage the failed plan. That fails too.

Here's the recovery, condensed from the [recorded tool calls](https://github.com/emrebayramc/gift-relay/blob/main/entry/live-turn.json):

```text
relay_stock()                         14 gifts
relay_solve(lost=[G01], back=[G03])   rejected: G03 is not missing
relay_stage()                         rejected: no valid solution staged
relay_solve(lost=[G01], back=[])      12 of 12 matched
relay_stage()                         ready for human review
```

I gave OpenClaw the conversation and the retry loop. I gave the matching problem to the Hungarian algorithm. After removing wrapped items, it maximizes coverage, then minimizes disrupted assignments, then favors higher-ranked wishes. There is no `approve` tool.

Try pinning T03. Now T01 and T02 have just **one** usable gift between them: the camera. The telescope is missing, the headphones are wrapped, and T03 is holding the paint set. You can stop searching the other tables. No shuffle will cover both tags.

## Demo

[![Gift Relay showing the four proposed swaps. Click to watch the live OpenClaw workflow.](https://raw.githubusercontent.com/emrebayramc/gift-relay/main/entry/desk.png)](https://emrebayramc.github.io/gift-relay/entry/gift-relay.mp4)

**[Play the full video (62 seconds, MP4)](https://emrebayramc.github.io/gift-relay/entry/gift-relay.mp4)** | [Video on GitHub](https://github.com/emrebayramc/gift-relay/blob/main/entry/gift-relay.mp4)

This is a live local turn with synthetic data. I shortened the startup wait. At about 24 seconds you can see the failed calls; at about 40 seconds you can see why the hold breaks the plan.

## Track

**Workshop Wonders.** The useful output for a volunteer is a four-label print job, or a specific shortage they can explain. In a second run I cancelled both the telescope and the kite. The agent reported 11 matches, with four tags competing for three gifts. Returning the kite restored coverage in the solver.

I also compared the solver's three priorities with exhaustive search on 500 small generated drives. They agreed on all 500. That's a local check, not a claim about time saved at a real event.

## Setup

[Source, sample drive, tool receipts and setup](https://github.com/emrebayramc/gift-relay)

For a no-login trial, [open the matching desk](https://emrebayramc.github.io/gift-relay/) or [download the standalone HTML](https://github.com/emrebayramc/gift-relay/releases/latest/download/gift-relay.html). **Sample replay** loads a separate recorded turn. The holds, approvals and printing are interactive.

For a fresh run, use Node 24.24.0 with Ollama running locally:

```sh
ollama pull qwen3:4b-instruct
npm ci --ignore-scripts
npm start
```

Open `http://127.0.0.1:4187` and choose **New update > Run OpenClaw**. Use anonymized IDs only. The desk saves approvals in your browser, and local run logs stay on disk.

**Credits:** I built this for Round 2 with OpenAI Codex assistance. OpenClaw 2026.12.14 ran Qwen3 4B Instruct through Ollama. Matching uses Anna Henningsen's `munkres-js`, based on Brian M. Clapper's implementation. The desk uses React, Lucide, DM Sans and Fraunces via Fontsource, and esbuild. I used Playwright and FFmpeg for the recording. No paid service is required.
