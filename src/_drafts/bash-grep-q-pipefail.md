---
title: "The Bash check that fails because the text was found"
tags: [linux, automation, troubleshooting]
---
With `set -o pipefail`, a script that pipes a command to `grep -q` can report a failure exactly when the text exists.

<!-- more -->

## The symptom

A script checks that a word is in the output of a command:

```bash
#!/usr/bin/env bash
set -euo pipefail

if my-command | grep -q 'ready'; then
  echo "found"
else
  echo "not found"
fi
```

It works for months.
Then, one day, it prints `not found`.
The output of the command is on the screen, and it contains `ready`.

The next run is correct again.

## Reproduce it

The problem depends on the size of the output.
With a large output, it is easy to see:

```bash
set -o pipefail

seq 1 10 | grep -q '^5$'
echo "small output: $?"

seq 1 1000000 | grep -q '^5$'
echo "large output: $?"
```

```text
small output: 0
large output: 141
```

The number 5 is in both outputs.
But the second line reports an error.

## The cause

Three correct behaviors, when combined, give a wrong result.

1. **`grep -q` stops at the first match.**
   It has its answer, so it does not read the rest.
2. **The first command still writes.**
   Its output has no reader now, so the kernel stops it with the `SIGPIPE` signal.
   The exit code is 128 + 13 = 141.
3. **`pipefail` reports the failure of any command in the pipe.**
   `grep` succeeded, but the first command did not.

`PIPESTATUS` shows the two codes:

```bash
seq 1 1000000 | grep -q '^5$'
echo "${PIPESTATUS[@]}"
```

```text
141 0
```

The second code is the one of `grep`, and it is a success.

## Why it is not regular

A pipe has a buffer, usually 64 KB on Linux.
If the full output fits in the buffer, the first command can finish before `grep` stops.
There is no signal, and no error.

The result then depends on three things: the size of the output, the position of the match, and the speed of each process.
A script can work on a laptop and fail on a busy build server.
It can also start to fail when a log becomes longer.

## The worst case: the negative check

A false failure is annoying.
A false success is dangerous:

```bash
if ! my-scanner | grep -q 'CRITICAL'; then
  echo "no critical problem"
fi
```

If the output is large and contains `CRITICAL`, the pipe can return 141.
The `!` changes this failure into a success.
The script says that there is no problem *because* it found one.

## The solutions

**Save the output first.**
This is the simplest solution, and often the best one:

```bash
output=$(my-command)

if grep -q 'ready' <<< "$output"; then
  echo "found"
fi
```

There is no pipe.
With `set -e`, a real failure of `my-command` stops the script, so no error is lost.
The output is also available for an error message.

**Use a process substitution.**
It fits an output that is too large for a variable:

```bash
if grep -q 'ready' < <(my-command); then
  echo "found"
fi
```

This form ignores the exit code of `my-command`.
A command that fails looks like a command with no match.

**Remove the `-q` option.**
Then `grep` reads everything, and the first command can finish:

```bash
if my-command | grep 'ready' > /dev/null; then
  echo "found"
fi
```

This form keeps the pipe and the protection of `pipefail`.
But the reason for it is not visible, so a comment is necessary.
Without it, a colleague can replace the line with `grep -q`, to make it shorter.

Solution             | Exit code of the command | Output in memory
---------------------|--------------------------|-----------------
Variable             | Checked, with `set -e`   | Yes
Process substitution | Ignored                  | No
`grep > /dev/null`   | Checked                  | No

It is better to keep `pipefail`.
It protects the script against the silent failures of all the other pipes.

## Other commands with the same behavior

`grep -q` is not the only command that stops early.
`head` does the same:

```bash
set -o pipefail
seq 1 1000000 | head -n 1
echo $?
```

`grep -m 1` and `sed 10q` are in the same group.

## Key points

- The exit code 141 means that a program wrote to a pipe with no reader.
- `pipefail` and a reader that stops early do not work well together.
- For a check in a script, save the output first, then search in it.
