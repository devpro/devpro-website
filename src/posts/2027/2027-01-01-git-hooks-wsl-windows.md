---
title: "Git hooks that work from both WSL and Git for Windows"
tags: [git, windows, linux, how-to]
image: ../images/git-hooks-wsl-windows.png
imageAlt: Git in WSL and Git for Windows run the same pre-push hook, which calls a Linux tool directly or through wsl.exe.
---
A Git hook written in WSL can fail when a Windows application runs it.
Three details make the same hook work on both sides.

<!-- more -->

## The problem

A repository is on the Windows drive, for example in `C:\Projects\my-app`.
The command line is WSL, where the path is `/mnt/c/Projects/my-app`.
A graphical Git client or an IDE on Windows uses the same repository through Git for Windows.

There is only one `.git/hooks` folder, so both sides run the same hook:

```bash
#!/bin/sh
exec my-check --repo "$(git rev-parse --show-toplevel)"
```

From WSL, the hook works.
From Windows, the shell is the one of Git for Windows, and `uname -s` gives `MINGW64_NT-10.0`.
This shell does not see the tools installed in Linux, so `my-check` is not found.

The solution is to call WSL from the hook, with `wsl.exe`.

## Detail 1: paths are rewritten

A direct call fails in a strange way:

```bash
wsl.exe -d Ubuntu --exec /usr/bin/printf '%s\n' hello
```

```text
execvpe(C:/Program Files/Git/usr/bin/printf) failed: No such file or directory
```

The shell of Git for Windows sees an argument that looks like a Linux path.
It changes it to a Windows path before it starts a Windows program, and `wsl.exe` is a Windows program.

One variable stops this:

```bash
export MSYS_NO_PATHCONV=1
```

## Detail 2: the path of the repository is a Windows path

In this shell, `git rev-parse --show-toplevel` gives `C:/Projects/my-app`.
Linux needs `/mnt/c/Projects/my-app`.
The `wslpath` command does the conversion, on the Linux side:

```bash
wslpath -a "C:/Projects/my-app"
```

## Detail 3: a test call can empty the input

Git sends data to some hooks on the standard input.
A `pre-push` hook receives one line for each reference that is pushed, with the commits.

A careful hook first checks that WSL answers:

```bash
wsl.exe -d Ubuntu --exec true
```

This call reads the standard input, even if `true` does not need it.
The real check then receives nothing: it has no commit to verify, and it can accept a push that it never checked.

The input of the test call must be empty:

```bash
wsl.exe -d Ubuntu --exec true </dev/null
```

## The complete hook

```bash
#!/bin/sh
repo=$(git rev-parse --show-toplevel)

# runs the check directly when the tool is there, which is the case in WSL
if command -v my-check >/dev/null 2>&1; then
  exec my-check --repo "$repo"
fi

# goes through WSL when Git for Windows runs the hook
if command -v wsl.exe >/dev/null 2>&1; then
  export MSYS_NO_PATHCONV=1
  wsl="wsl.exe -d Ubuntu --exec"
  if $wsl true </dev/null >/dev/null 2>&1; then
    exec $wsl sh -c 'exec /usr/local/bin/my-check --repo "$(wslpath -a "$1")"' check "$repo"
  fi
fi

echo "my-check is not found, so this push is blocked. Use git push --no-verify to push without the check." >&2
exit 1
```

Two more choices are important here:

- **The path of the tool is absolute in the WSL call.**
  `wsl.exe --exec` does not start a login shell, so a tool added to the `PATH` in `.bashrc` or `.profile` is not found.
- **The hook blocks when it cannot check.**
  A warning on a push that succeeds is easy to miss, and a broken hook can then stay broken for weeks.

## Test it from both sides

Git for Windows can be started from WSL, so one terminal is enough:

```bash
git push --dry-run
"/mnt/c/Program Files/Git/cmd/git.exe" push --dry-run
```

A dry run executes the `pre-push` hook, but sends nothing.

## What to remember

- `MSYS_NO_PATHCONV=1` keeps Linux paths as they are.
- `wslpath` converts the path of the repository.
- `</dev/null` protects the input of the hook.
