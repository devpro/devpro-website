---
title: "Node.js hangs at startup in a microVM, with no output"
tags: [linux, virtualization, troubleshooting]
image: ../images/nodejs-hangs-microvm-entropy.png
imageAlt: Node.js calls getrandom at startup and waits for a kernel without entropy. The CPU or a virtio-rng device of the host can provide it.
---
In a small virtual machine, a Node.js program can wait forever before its first line of code, because the kernel has no random numbers to give.

<!-- more -->

## The symptom

A Firecracker microVM boots a Linux kernel in about one second.
The init script then starts a Node.js program.
After that, nothing happens:

- There is no output, not even from a `console.log` on the first line.
- There is no error and no crash.
- The process exists and uses no CPU.

One detail makes the search harder: `node --version` works.
The binary is therefore correct, with all its libraries.

## The wrong idea

The first suspect is the output.
A microVM has only a serial console, and Node.js does not write to all outputs in the same way.

A synchronous write removes this doubt:

```js
require('node:fs').writeSync(1, 'started\n')
```

This line also prints nothing.
The process stops before it runs any JavaScript.

## The cause

During its startup, Node.js asks the kernel for random bytes, to initialize V8 and OpenSSL.
It uses the `getrandom` system call.
By default, this call waits until the random number generator of the kernel is ready.

To become ready, the kernel collects unpredictable events, named entropy.
A physical machine has many of them: disks, network cards, a keyboard.
A microVM has almost no devices and does almost nothing.
The events do not come, and `getrandom` waits.

`node --version` works because it prints a constant and stops before this step.

Node.js is not special here.
Any program that calls `getrandom` with its default options can wait in the same way.

## The diagnosis

Three commands in the guest confirm the cause.
As Node.js cannot start, they run from the shell of the init script:

```bash
cat /proc/sys/kernel/random/entropy_avail
ls /sys/class/misc/
dmesg | grep -i random
```

On the machine with the problem:

- `entropy_avail` was `0` at boot, and only `5` eight seconds later.
- `/sys/class/misc/` had no `hw_random` entry, so the guest had no hardware source of random numbers.
- `dmesg` showed `random: fast init done`, but never `random: crng init done`.

The last line is the clearest sign.
Without `crng init done`, the generator is not ready.

A short test with a time limit is useful in a boot script:

```bash
timeout 10 node -e 'console.log("started")'
echo "exit code: $?"
```

The exit code `124` means that the time limit stopped the program.

## The fix

The guest kernel was an old one, Linux 4.14, from a quick start guide.
A more recent kernel, Linux 6.1 with the configuration that Firecracker publishes, solved the problem with no other change.
The line `crng init done` came after 10 milliseconds.

There are two good sources of random numbers for a guest.

**The CPU.**
Modern processors have an instruction that gives random numbers.
The kernel can trust it from the start:

```ini
CONFIG_RANDOM_TRUST_CPU=y
```

**The host.**
The hypervisor can give the guest a `virtio-rng` device, which reads random numbers from the host.
In a Firecracker configuration file, one line adds it:

```json
{
  "entropy": {}
}
```

The guest kernel needs the driver for this device:

```ini
CONFIG_HW_RANDOM=y
CONFIG_HW_RANDOM_VIRTIO=y
```

This is the second gotcha.
Firecracker accepts the device even when the guest kernel has no driver for it.
The configuration looks correct, there is no error, and the program still waits.

It is a good idea to use the device in all cases.
It costs almost nothing, and some kernel versions or processors do not offer the first solution.
Linux 6.18, for example, no longer has the `CONFIG_RANDOM_TRUST_CPU` option.

## What about recent kernels?

Since version 5.4, Linux can create entropy by itself when a program waits for it.
A recent kernel is therefore much less exposed.
The problem stays real for old guest kernels, and for minimal images from old guides.

## Key points

- A program that is silent, idle and alive often waits for the kernel.
- `node --version` proves that the binary is correct, not that Node.js can start.
- For a microVM, check two things: the `virtio-rng` device on the host side, and its driver in the guest kernel.

References:

- [Firecracker documentation: entropy device](https://github.com/firecracker-microvm/firecracker/blob/main/docs/entropy.md)
- [getrandom manual page](https://man7.org/linux/man-pages/man2/getrandom.2.html)
