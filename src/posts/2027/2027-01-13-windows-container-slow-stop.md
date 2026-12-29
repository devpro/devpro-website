---
title: "Why a Windows container takes two minutes to stop"
tags: [windows, container, troubleshooting]
image: ../images/windows-container-slow-stop.png
imageAlt: 'Time to remove a Windows container: about one second in most cases, and 121 seconds after a detached process.'
---
The work in the container is done in seconds, but `docker rm -f` takes two minutes.
The cause can be a background process that ended a long time ago.

<!-- more -->

## The symptom

A CI job runs in a Windows container.
All the steps are green, but the job does not end.
The log shows that the time goes to one command:

```bash
docker rm -f <container>
```

It takes 1 minute and 46 seconds.
For most Windows containers, it takes less than one second.

The Docker engine writes the reason in the Application log of Windows:

```text
Container failed to exit within 1m15s of kill - trying direct SIGKILL
```

So the engine asks the container to stop, waits for more than a minute, and then tries again with more force.

## Find what blocks the container

The message does not say which process is the problem.
The method is simple: start a container, do one thing in it, and time the removal.

```powershell
docker run -d --name stop-test --isolation=process <windows-image> ping -n 3600 127.0.0.1
docker exec stop-test <command>
(Measure-Command { docker rm -f stop-test }).TotalSeconds
```

What ran in the container                    | Time of `docker rm -f`
---------------------------------------------|-----------------------
Nothing                                      | 0.6 s
A Node.js server, still running              | 0.8 s
1 GB written in 20,000 files                 | 1.5 s
A WMI query                                  | 0.8 to 1.0 s
A Node.js server, attached, then stopped     | 1.0 s
A Node.js server, **detached**, then stopped | **121.0 s**

The number of files is not important, and neither is a process that still runs.
Only one case is slow: a process that was started detached, even if it is no longer there.

## What a detached process is

In Node.js, this is one option of `spawn`:

```javascript
import { spawn } from 'node:child_process';

const server = spawn('node', ['server.js'], {
  detached: true,
  stdio: 'ignore',
});
server.unref();
```

It is a common way to start a server in the background, because the server continues after the command that started it.
Many command line tools do this with their `start` command, so a job can use a detached process without a trace of it in the pipeline.

The measurements were made with process isolation, where the container shares the kernel of the host.
They show the effect, but not the exact reason inside Windows.

## What does not help

- **To stop the process before the end.**
  The container is slow to stop even when the process ended correctly.
- **To stop the main process of the container first.**
  The container then takes 120.8 seconds to stop by itself, and `docker rm -f` takes 0.1 second.
  The total time is the same.

## What helps

### Do not detach in a container

A container does not need a detached process.
A small script can start the server, run the tests and stop the server:

```javascript
import { spawn, spawnSync } from 'node:child_process';

const server = spawn('node', ['server.js'], { stdio: 'inherit' });
const tests = spawnSync('node', ['--test'], { stdio: 'inherit' });
server.kill();
process.exit(tests.status ?? 1);
```

The server is attached to the script, which is the case that took 1.0 second in the table.

A tool that detaches its server often has an option to stay in the foreground, such as `--foreground` or `--no-daemon`.
It is the option to use in a container.

### Do not wait for the removal

When the tool cannot change, the job can end before the container is removed.
The files are copied first, then the removal continues in the background:

```powershell
docker cp stop-test:C:\results .\results
Start-Process docker -ArgumentList "rm", "-f", "stop-test" -WindowStyle Hidden
```

There are two consequences to manage:

- Several containers can be in the process of removal at the same time, so each one needs a unique name.
- If the machine stops during the removal, a container can stay.
  A cleanup at the next start, based on a label, removes it.

```powershell
docker ps -aq --filter "label=ci-job" | ForEach-Object { docker rm -f $_ }
```

A hosted CI service can stop the background process at the end of the job.
This second solution is for a self-hosted runner.

## What to remember

- A slow stop is not always caused by something that still runs.
- In a Windows container with process isolation, one detached process costs about two minutes.
- One container, one action and one timer are enough to find the cause.
