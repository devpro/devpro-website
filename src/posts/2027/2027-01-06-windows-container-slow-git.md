---
title: "Git takes 600 ms to start in a Windows container"
tags: [windows, container, git, troubleshooting]
image: ../images/windows-container-slow-git.png
imageAlt: 'Time to start git in a Windows container: 654 ms with no variable, 615 ms with LANG, 145 ms with LC_ALL=C.UTF-8 and 43 ms with LC_ALL=C.'
---
After a Windows update, a test suite in a Windows container became almost three times slower.
One environment variable, `LC_ALL=C`, solved it.

<!-- more -->

## The symptom

A CI job runs the tests of a Node.js project in a Windows container.
One day, these tests go from about 100 seconds to more than 200 seconds.
The code did not change, and neither did the image.

The history of the jobs gives the exact moment: the first slow run is the first run after a Windows update and a restart.
The Windows event log confirms it:

```powershell
Get-WinEvent -FilterHashtable @{
  LogName = "System"
  ProviderName = "Microsoft-Windows-WindowsUpdateClient"
  Id = 19
}
```

The slowest tests have one thing in common: they start `git` many times.

## Measure one thing at a time

The first step is to leave the CI tool out.
A container started by hand, from the same image, is as slow as the job.

The next step is to time the start of a few programs, 20 times each:

```powershell
function T($label, $block) {
  $ms = (Measure-Command { 1..20 | ForEach-Object { & $block } }).TotalMilliseconds
  "{0,-10} {1,6:N0} ms each" -f $label, ($ms / 20)
}

T "cmd" { cmd /c exit }
T "git" { git --version > $null }
T "node" { node --version > $null }
```

Program | Host  | Container, process isolation | Container, Hyper-V isolation
--------|-------|------------------------------|-----------------------------
`cmd`   | 23 ms | 35 ms                        | 13 ms
`git`   | 62 ms | 662 ms                       | 250 ms
`node`  | 63 ms | 140 ms                       | 185 ms

In this table, `git` and `node` come from a folder of the host mounted in the container.

Windows starts processes fast enough, as `cmd` shows.
The problem is mostly with `git`.

## The usual suspects are innocent

- **The CPU and memory limits**: without them, `git` still takes 635 ms.
- **The mounted folder**: from the disk of the container, `git` takes 704 ms with process isolation.
- **Microsoft Defender**: a recording made with `New-MpPerformanceRecording` shows one scan of `git.exe`, and not one for each start.
- **File lookups**: 2,000 lookups take the same time in the container and on the host.

## The language setup

Git for Windows uses gettext to translate its messages, so it looks for the language of the user when it starts.
A test with different variables shows the cost:

Variable           | Time to start `git`
-------------------|--------------------
None               | 654 ms
`LANG=en_US.UTF-8` | 615 ms
`LC_ALL=C.UTF-8`   | 145 ms
`LC_ALL=C`         | 43 ms

With the `C` locale, there is no translation, so gettext does not look for a language.

## The fix

The variable goes in the command that starts the container:

```bash
docker run -e LC_ALL=C <windows-image> <command>
```

It can also go in the Dockerfile:

```dockerfile
ENV LC_ALL=C
```

The full test suite went from 281 seconds to 61 seconds.

There is one side effect: the messages of the tools that use gettext stay in English, and tools that read the locale no longer expect UTF-8.
`LC_ALL=C.UTF-8` is a compromise when this matters.

## Why an update can cause this

With process isolation, a container shares the kernel of the host.
Here, the update moved the host to build 26300, while the image was still on build 26100.
With Hyper-V isolation, the container has a kernel of its own build, and `git` starts in 71 ms from the disk of the container.

The measurements point to a slow call that reads the language of Windows when the two builds differ.
They do not show which call it is, and a newer monthly build of the image did not remove the delay.

## What to remember

- A host update can slow down a container, even if its image does not change.
- A small table of start times finds the guilty program faster than a profiler.
- In a Windows container that calls `git` often, `LC_ALL=C` is worth a try.
