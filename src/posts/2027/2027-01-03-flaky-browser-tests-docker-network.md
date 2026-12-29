---
title: "ERR_NETWORK_CHANGED: browser tests that fail because of another container"
tags: [testing, container, network, troubleshooting]
image: ../images/flaky-browser-tests-docker-network.png
imageAlt: A container starts and creates a network interface. At the same moment, a page load in Chromium fails with ERR_NETWORK_CHANGED.
---
Browser tests fail at random with a network error, even on `localhost`.
The application is correct, and so are the tests: the cause is a container that starts or stops on the same machine.

<!-- more -->

## The symptom

A Playwright test suite runs in a CI job.
Most runs are green, but from time to time a page does not load:

```text
page.goto: net::ERR_NETWORK_CHANGED at http://localhost:8080/
```

The failing test is never the same one, and a second run is often green.
The easy answer is "the machine was busy".
But the error is not a timeout and not a refused connection.
The message is exact: the network changed.

## The cause

Chromium watches the network of the machine.
On a laptop, this is useful: when the Wi-Fi changes, the old connections are often dead, so the browser drops them and reports `ERR_NETWORK_CHANGED`.
It does this for all addresses, `localhost` included.

For Chromium, a change is a network interface or an address that appears or disappears.
Docker makes such changes all the time.
When a container starts on a bridge network, Docker creates a virtual interface on the host, with a name such as `veth1a2b3c4`.
When the container stops, Docker removes it.

This command shows the changes live:

```bash
ip monitor link address
```

In another terminal, one short container is enough to see many lines:

```bash
docker run --rm alpine true
```

## Which browsers are affected

A browser in a container normally sees nothing, because the container has its own network.
Two cases are different:

- The browser runs directly on the machine.
- The browser runs in a container with the **host network**, for example with `docker run --network host`.

In these cases, the browser sees each container that starts or stops.
It can belong to the same job, to another job, or to another project.
A local Kubernetes cluster that starts creates many of them in a few seconds.

## Why it is so rare

A small experiment shows how the failure behaves.
A local server closes each connection after its answer, so each page load opens a new one.
Two pages load it in a loop, first alone, and then while a container starts and stops five times.

Phase                     | Page loads | `ERR_NETWORK_CHANGED`
--------------------------|------------|----------------------
No container              | 359        | 0
Containers start and stop | 1,140      | 1

In a second experiment, the server waits 6 seconds before it answers.
No request fails, because the connection is already open when the container starts.

In these tests, only a request that was about to connect was lost.
This moment is very short, but a suite with many tests and many containers finds it sooner or later.

## Confirm the cause

While the browser tests run, a loop in another terminal starts containers until `Ctrl+C`:

```bash
while true; do docker run --rm alpine true; done
```

If the tests fail more often with the loop, the cause is found.
As the failure is rare, one green run proves nothing: compare several runs with the loop and without it.

## The best fix: a network for the tests

The browser must run on a network that nothing else changes.
A Docker network for the job does this:

```bash
docker network create e2e

docker run -d --name app --network e2e <application-image>

docker run --rm --network e2e \
  -e BASE_URL=http://app:8080 \
  <playwright-image> npx playwright test

docker rm -f -v app
docker network rm e2e
```

The browser reaches the application by the name of its container, and not with `localhost`.
The address comes from a variable, so the tests also work without a container:

```ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
  },
})
```

When the application and the tests are in the same container, it is simpler: the default network is enough, without `--network host`.

The host network is often there for another reason: the job must reach a container that it started, and `localhost` works at once.
If one job builds images, starts containers and runs browser tests, a split is a good choice:

1. One job with access to Docker, for the images.
2. One job without access to Docker, on its own network, for the browser tests.

The second job is more stable, and it also has fewer permissions.

## When the host network is necessary

Some tests start containers themselves, and cannot leave the network of the machine.
They need a retry, but the simple one has two problems:

```ts
try {
  await page.goto(url)
} catch {
  await page.goto(url)
}
```

It hides all errors, and the second try can fail with another message:

```text
page.goto: Navigation is interrupted by another navigation
to "chrome-error://chromewebdata/"
```

After a failed load, Chromium shows its own error page.
This page is a navigation too, and it arrives a little after the error: 57 milliseconds in the experiment above.
It interrupts a retry that starts too early.

The correct order is: read the error, wait for the error page, then try again one time.

```ts
import type { Page } from '@playwright/test'

export async function gotoStable(page: Page, url: string) {
  try {
    return await page.goto(url)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (!message.includes('net::ERR_NETWORK_CHANGED')) throw e

    console.warn(`network change, one more try: ${url}`)
    await page
      .waitForURL('chrome-error://chromewebdata/', { waitUntil: 'commit', timeout: 5_000 })
      .catch(() => console.warn('no error page came'))
    return page.goto(url)
  }
}
```

A refused connection or a timeout is a real failure, so the test still shows it.
The log line tells how often the retry is used.

The `retries` option of Playwright is less precise.
It runs the full test again for any error, so the suite becomes slower, and a real defect that appears one time in three also passes.
It is useful while the cause is unknown, if the report shows the tests that needed a retry.

## The application has the same problem

A script, a style sheet or an API call can be lost in the same way.
Then the page opens, but a part of it is missing.

This is not only a problem of tests.
A user who connects to a VPN, or moves to another Wi-Fi network, can get the same error.
For a request that the page cannot work without, a short retry is useful:

```ts
async function fetchRetrying(url: string, attempts = 4): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url)
    } catch (e) {
      if (attempt >= attempts) throw e
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt))
    }
  }
}
```

`fetch` rejects only when there is no answer, so an HTTP error such as `500` is not sent again.
This is safe for a `GET`.
A request that changes data needs more care, because the server can have received the first one.

## Key points

- `ERR_NETWORK_CHANGED` is about the machine, and not about the application.
- On the host network, a browser sees each container that starts or stops.
- The best fix is a separate network for the browser tests.
- If this is not possible, retry only this error, one time, after the error page of the browser.
