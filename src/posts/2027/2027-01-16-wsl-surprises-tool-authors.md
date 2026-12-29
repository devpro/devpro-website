---
title: "Three WSL surprises for people who write developer tools"
tags: [windows, linux, automation, troubleshooting]
image: ../images/wsl-surprises-tool-authors.png
imageAlt: On WSL, a Windows drive sends no file events, a full scan of it takes 3 min 40 s, and the clock went back 26 times in three days.
---
WSL is a real Linux, so most tools work without a change.
Three behaviors are different, and each one can create a defect that is difficult to understand.

<!-- more -->

## 1. No file events on a Windows drive

A tool that watches files uses inotify, the Linux service that sends an event when a file changes.
Hot reload, test runners in watch mode and sync tools all depend on it.

This small Node.js script counts the events in a folder:

```javascript
import fs from 'node:fs';

let count = 0;
fs.watch(process.argv[2], () => count++);
setInterval(() => console.log('events:', count), 1000);
```

One file is created in each folder while the script runs:

Folder                 | File created by | Events
-----------------------|-----------------|-------
`/home/<user>/project` | Linux           | 2
`/mnt/c/project`       | Windows         | 0

There is no error: the tool starts, says that it watches, and never reacts.

The folders in `/mnt/c` are not on a Linux disk.
WSL reaches them with a network protocol, 9P, which does not send the changes made by Windows.

**What to do:**

The best solution is to keep the project in the Linux file system.
When this is not possible, the tool must read the files at intervals, which is called polling.

Many tools have an option for this.
With the chokidar library, it is `usePolling`:

```javascript
import chokidar from 'chokidar';

const onWindowsDrive = /^\/mnt\/[a-z]\//i.test(folder);
chokidar.watch(folder, { usePolling: onWindowsDrive, interval: 1000 });
```

Polling costs more, so it is on only for the folders that need it.

## 2. A full scan of a Windows drive is very slow

Each file access on `/mnt/c` goes from Linux to Windows and back.
For one file, the difference is not visible.
For a tool that opens thousands of small files, it changes everything.

A security scanner that read a full project on `/mnt/c` took 3 minutes and 40 seconds.
With only the useful files, it took 4.5 seconds.

**What to do:**

The first rule is not to walk through all the folders.
In a Git repository, the index already has the list of files, so `node_modules` and the build folders are never opened:

```bash
git ls-files -- '*package-lock.json' '*.csproj' '*go.mod'
```

The second rule is to look for the files only once.
If three checks need the project files, one search can serve all three.

## 3. The clock can go back

When Windows wakes up after hibernation, WSL corrects the clock of Linux.
The correction can go back in time, by a few seconds.
The system log shows it:

```bash
journalctl --since "-3 days" | grep -c "Time jumped backwards"
```

On a machine that often hibernates, the answer was 26 in three days.

This breaks code that looks correct:

```javascript
const start = Date.now();
await work();
const duration = Date.now() - start; // can be negative
```

A cache has the same problem.
A file written "in the future" has a negative age, and the code can decide that it is not valid, or that it is always valid.

**What to do:**

For a duration, a monotonic clock never goes back:

```javascript
const start = performance.now();
await work();
const duration = performance.now() - start;
```

For a date that is stored and read later, a monotonic clock does not help, because it starts again with each process.
The code must accept a small step back:

```javascript
const STEP_BACK_MS = 60_000;

function isFresh(savedAt, maxAgeMs, now = Date.now()) {
  const age = now - savedAt;
  return age >= -STEP_BACK_MS && age < maxAgeMs;
}
```

A date a few seconds in the future is accepted.
A date far in the future is refused, because it would stay valid for too long.

### The other side: the clock can jump forward

During sleep, the programs in WSL are stopped, but the time continues.
A job that worked for 8 minutes can show a duration of 90 minutes, and a timeout can end a job that did nothing wrong.

A regular timer detects this.
If a timer of 5 seconds runs after 10 minutes, the machine was asleep:

```javascript
let last = Date.now();
let sleptMs = 0;

setInterval(() => {
  const now = Date.now();
  if (now - last > 30_000) sleptMs += now - last;
  last = now;
}, 5_000);
```

The time asleep is then removed from the duration.

## How to detect WSL

Some of these rules are only for WSL.
The environment has a variable with the name of the distribution:

```bash
if [ -n "$WSL_DISTRO_NAME" ]; then
  echo "WSL: $WSL_DISTRO_NAME"
fi
```

A system service does not always have this variable.
The version of the kernel is another sign, as it normally contains `microsoft`:

```bash
grep -qi microsoft /proc/version && echo "WSL"
```

It is often better to test the path or the behavior than the system.
A project in `/home` on WSL needs no polling at all.

**What to remember:**

- On `/mnt/c`, changes made by Windows send no event, so a watcher needs polling.
- `git ls-files` is faster than a walk through the folders.
- A duration uses a monotonic clock, and a stored date accepts a small step back.
