---
title: "Function not implemented: when tar fails in an arm64 container"
tags: [container, linux, troubleshooting]
image: ../images/arm64-qemu-function-not-implemented.png
imageAlt: The arm64 tar calls openat2, which QEMU 8.2.2 and 9.0.2 do not know, and QEMU 10.2.1 does.
---
An arm64 image builds well on an arm64 machine, but `tar` fails when the same image runs with emulation on an amd64 machine.
The cause is not in the image: it is an old version of QEMU.

<!-- more -->

## The symptom

Docker can run an arm64 image on an amd64 machine, with the `--platform` option:

```bash
docker run --rm --platform linux/arm64 <image> uname -m
```

```text
aarch64
```

This works, and so do most commands.
Then a script extracts an archive, and each file fails:

```text
tar: <file>: Cannot open: Function not implemented
```

The disk is not full, the permissions are correct, and the archive is good.
On a real arm64 machine, the same image has no error.

## How the emulation works

The kernel of the amd64 machine cannot run an arm64 program.
A Linux feature, `binfmt_misc`, tells it to start such a program with QEMU.

QEMU translates two things:

- the instructions of the processor
- the system calls, which are the requests of the program to the kernel

"Function not implemented" is the text of the error `ENOSYS`: the program asked for a system call that does not exist.
Here, the kernel has it, but QEMU does not know it.

## Find the missing system call

QEMU can print each system call of the program:

```bash
docker run --rm --platform linux/arm64 -e QEMU_STRACE=1 <image> \
  tar xzf archive.tgz 2>&1 | grep -i unknown
```

```text
Unknown syscall 437
```

The number 437 is `openat2`, a recent way to open a file with more control on the path.

GNU tar 1.35, as built in Ubuntu 26.04, uses `openat2` to extract files.
QEMU can translate it only since version 9.2.

This explains why the failure appears after a simple update of the base image: the new `tar` asks for something that the old QEMU does not know.

## Check the version of QEMU

The emulator is on the host, and not in the image.
This command shows which one the kernel uses:

```bash
cat /proc/sys/fs/binfmt_misc/qemu-aarch64
```

```text
enabled
interpreter /usr/libexec/qemu-binfmt/aarch64-binfmt-P
flags: POF
```

On Debian and Ubuntu, with the `qemu-user-static` package, this command gives the version:

```bash
qemu-aarch64-static --version
```

Source                                   | QEMU   | `openat2`
-----------------------------------------|--------|----------
Ubuntu 24.04                             | 8.2.2  | No
Canonical Server Backports, Ubuntu 24.04 | 9.0.2  | No
Ubuntu 26.04                             | 10.2.1 | Yes

## The solutions

### Use a real arm64 machine

This is the best solution for a CI pipeline.
GitHub has arm64 runners, for example:

```yaml
jobs:
  build:
    runs-on: ubuntu-24.04-arm
```

There is no emulation, so there is no missing system call, and the job is also much faster.

### Update the distribution of the host

An Ubuntu 26.04 host has a QEMU that knows `openat2`.
For WSL, an export of the distribution before the update is a good precaution:

```powershell
wsl --export Ubuntu D:\backup\ubuntu.tar
```

### Install a recent QEMU with a container

The `tonistiigi/binfmt` image registers a recent version of QEMU:

```bash
docker run --privileged --rm tonistiigi/binfmt --install arm64
```

It is quick, but there are two points to know:

- The container is privileged, so it has full access to the host.
- On WSL, the registration is lost at the next restart, and a privileged container can also reset the `binfmt_misc` entries.
  The `WSLInterop` entry is one of them, and without it, Windows programs no longer start from Linux.

This command shows if the entry is still there:

```bash
cat /proc/sys/fs/binfmt_misc/WSLInterop
```

### Keep the previous base image

When the host cannot change, the arm64 image can stay on the previous version of its base image, for a limited time.
A comment with the reason helps to remove this limit later.

## What to remember

- "Function not implemented" in an emulated container often means that QEMU is too old.
- `QEMU_STRACE=1` gives the number of the missing system call.
- The emulator belongs to the host, so a new image can break on an old host.
