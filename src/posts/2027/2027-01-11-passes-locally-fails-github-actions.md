---
title: "The tests pass locally and fail on GitHub Actions"
tags: [automation, testing, container, troubleshooting]
image: ../images/passes-locally-fails-github-actions.png
imageAlt: A workstation and a GitHub runner differ in processors, Docker cache and files, and one local command reproduces each difference.
---
A container with the same image as the CI is a good start, but it is not the same machine.
These differences explain many failures, and most of them can be reproduced locally.

<!-- more -->

## The number of processors

A limit on the CPU of a container does not change the number of processors that it sees.
On a machine with 22 processors:

```bash
docker run --rm --cpus 2 node:24-slim nproc
```

```text
22
```

The container has the time of 2 processors, but `nproc` counts 22.
A tool that starts one worker for each processor starts 22 workers, and each one is very slow.
The opposite is also true: a test that depends on a high number of workers can fail on a small runner.

The option `--cpuset-cpus` gives real processors to the container, and the count is then correct:

```bash
docker run --rm --cpuset-cpus 0-1 node:24-slim nproc
```

```text
2
```

Without a container, `taskset` does the same:

```bash
taskset -c 0-1 npm test
```

This is the easiest way to see how a test suite behaves on a small runner.

Not all tools count in the same way.
In Node.js 24, `os.availableParallelism()` reads the limit of the container and gives 2 in both cases.
So two tools in the same job can disagree on the size of the machine.

## The timeouts

A test that takes 4 seconds on a workstation can take 12 seconds on a shared runner.
If its timeout is 5 seconds, it always passes locally and often fails in the CI.

A larger timeout is not always the right fix.
A fixed wait, such as `sleep 5`, is a bet on the speed of the machine.
A loop that waits for a condition, with a generous limit, works on both:

```bash
for i in $(seq 60); do
  curl -fs http://localhost:8080/health && break
  sleep 1
done
```

## The Docker cache

A local build reads the layers that are already on the machine.
A GitHub runner starts with an empty cache, so each instruction runs again.

A line such as `RUN apt-get install <package>` can stay in the local cache for months, and fail only on the runner because the package no longer exists.

Two options show it locally:

```bash
docker build --no-cache --pull .
```

`--no-cache` runs each instruction, and `--pull` looks for a newer base image.

## The versions of the tools

The workflow asks for a version, and the local machine often has another one:

```yaml
- uses: actions/setup-go@v6
  with:
    go-version-file: go.mod
```

The direction of the difference can be a surprise.
A security check can pass locally because the local compiler is newer and already has the fix, and fail on GitHub with the older version of `go.mod`.

One file must decide for both sides: `go.mod`, `global.json`, `.nvmrc` or `packageManager` in `package.json`.

## The tools that are already there

The Ubuntu runner of GitHub contains about 30 GB of tools.
A script can use `jq`, `zip` or `az` for years without an installation step.
The same script fails in a small container, and also on a self-hosted runner.

GitHub publishes the content of each image in the [actions/runner-images](https://github.com/actions/runner-images) repository.
It is the reference to know if a tool is there, and in which version.

The image also changes with time.
`ubuntu-latest` moves to a new version of Ubuntu from one week to the next, while `ubuntu-24.04` stays the same.

## The files that are not in Git

A local folder contains more than the repository: generated files, a `.env` file, an old build.
A test can read one of them, and nobody notices until the CI runs from a clean clone.

A clean copy of the last commit shows it in a few seconds:

```bash
dir=$(mktemp -d)
git archive HEAD | tar -x -C "$dir"
cd "$dir" && npm ci && npm test
```

## The network and the ports

On GitHub, each job has its own machine, so port 5432 is always free.
On a workstation, a database of another project can use it.

The test then fails, or worse, it passes with the wrong database.
A port from the environment, with a default value, solves this:

```bash
export DB_PORT="${DB_PORT:-5432}"
```

## A short checklist

Symptom on GitHub            | Local check
-----------------------------|-------------------------------------
Timeout, or random failures  | `taskset -c 0-1 <command>`
Package not found in a build | `docker build --no-cache --pull .`
File not found               | Run from a `git archive` copy
Command not found            | Compare with `actions/runner-images`
Different result of a linter | Compare the versions of the tools

## What to remember

- The same image does not mean the same environment.
- `--cpus` limits the time, and `--cpuset-cpus` limits the number.
- A clean copy, an empty cache and two processors reproduce most of the failures.
