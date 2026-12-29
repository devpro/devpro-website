---
title: "Not found is not the same as could not check"
tags: [kubernetes, automation, testing]
image: ../images/not-found-is-not-unknown.png
imageAlt: 'Three answers to "does the pod exist?": keep it when it is found, delete after a 404, and check again after any other error.'
---
A cleanup job that treats every error as "the resource does not exist" can delete resources that work perfectly.

<!-- more -->

## A small function with a big effect

A platform starts one pod for each user session, and keeps the list of sessions in a database.
A cleanup job compares the two.
If the pod of a session is gone, the job removes the session and all its resources.

The job needs to know if a pod exists:

```js
async function podExists(name, namespace) {
  try {
    await api.readNamespacedPod({ name, namespace })
    return true
  } catch {
    return false
  }
}
```

This code is short, easy to read, and passes its tests:

- the pod exists: the result is `true`
- the pod does not exist: the API answers `404`, and the result is `false`

The danger is in the `catch` block, which accepts every error.

## What else can fail

The API of Kubernetes can give no answer, or another answer, for many reasons:

Error          | Meaning                      | Is the pod gone?
---------------|------------------------------|-----------------
`404`          | The pod does not exist       | Yes
`403`          | A permission is missing      | Unknown
`429`          | Too many requests            | Unknown
`500`, `503`   | The API server has a problem | Unknown
`ECONNREFUSED` | The API server restarts      | Unknown
`ETIMEDOUT`    | The network is slow or cut   | Unknown

Only the first line permits a deletion.
For all the others, the function above also says `false`.

The scenario is then simple.
The API server restarts during an update.
For ten seconds, it refuses all connections.
The cleanup job runs at this moment, finds that "no pod exists", and removes all the sessions.
When the API server is back, the job deletes the pods of all the active users.

A short failure of the network becomes a permanent loss.

## Three answers, not two

The question "does it exist?" has three possible answers.
A boolean has space for only two of them.

```js
async function podState(name, namespace) {
  try {
    await api.readNamespacedPod({ name, namespace })
    return 'present'
  } catch (e) {
    if (e.code === 404) return 'gone'
    console.warn(`cannot check the pod ${name}: ${e.message}`)
    return 'unknown'
  }
}
```

The job acts only on a certain answer:

```js
for (const session of sessions) {
  const state = await podState(session.podName, session.namespace)
  if (state === 'gone') await removeSession(session)
}
```

For `unknown`, the job does nothing.
It runs again some seconds later, and the answer is then probably clear.
A resource that stays one minute too long costs almost nothing.
A resource that is deleted by mistake can cost a lot.

The log line is necessary too.
A permission that is missing gives `unknown` at each run.
Without a message, the cleanup stops working and nobody knows it.

## Test the failure

The two tests from the beginning are not sufficient.
The important test is the third one:

```js
test('a refused request does not mean that the pod is gone', async () => {
  api.readNamespacedPod = async () => {
    throw Object.assign(new Error('Forbidden'), { code: 403 })
  }
  assert.equal(await podState('my-pod', 'demo'), 'unknown')
})
```

A test on a real cluster is also possible, and easier than it seems.
It is difficult to stop an API server at the right moment, but it is easy to remove a permission:

1. Start the application and one session.
2. Remove the `get` permission on pods from the role of the application.
3. Restart the application, so that it checks all its sessions.
4. Verify that the session and its pod are still there.

This method gives a `403` each time, with no luck and no special tool.
It needs a cluster that enforces RBAC.
With the first version of the function, this test deletes a pod that works.
With the second one, the pod stays.

## The same mistake in other places

The pattern is common, because it looks like good error management:

- **A file.**
  `fs.existsSync` in Node.js returns `false` when the folder is not readable.
  To know the difference, call `fs.statSync` and read the error code: `ENOENT` means that the file does not exist, and `EACCES` that the access is refused.
- **A shell script.**
  `if ! curl -sf "$url"` is true for a `404`, and also for a DNS failure.
- **A list.**
  An error that becomes an empty list says "there is nothing".
  A synchronization job then deletes everything on the other side.

## Key points

- An error gives no information about the resource, except when it is a precise "not found".
- Before a deletion, require a proof, not an absence of proof.
- When the answer is not known, wait and check again.
