---
title: "docker rm -f leaves volumes behind, even with --rm"
tags: [container, storage, automation]
image: ../images/docker-rm-anonymous-volumes.png
imageAlt: The docker rm -f command removes the container, but 50 runs of a MongoDB container leave 100 volumes.
---
A script that removes all its containers can still fill the disk, because `docker rm -f` does not remove the anonymous volumes.

<!-- more -->

## The symptom

A test script starts a database, runs the tests, and removes the container at the end.
The script is clean: `docker ps -a` shows nothing.

Some weeks later, the disk is full.
`docker volume ls` shows hundreds of volumes with names like this one:

```text
local     3f1c0a9be6d2f5c4a1e87b90d6...
```

## Where these volumes come from

An image can declare a volume in its `Dockerfile`:

```dockerfile
VOLUME /var/lib/postgresql/data
```

When a container starts with no volume for this path, Docker creates one and gives it a random name.
This is an anonymous volume.
The command line says nothing about it.

Many images of databases do this.
One command shows the volumes that an image declares:

```bash
docker image inspect mongo:9 | jq '.[0].Config.Volumes'
```

```json
{
  "/data/configdb": {},
  "/data/db": {}
}
```

Each container of this image creates two volumes.
A pipeline with 50 runs in a day creates 100 volumes.

## The `--rm` option is not enough

The documentation says that `--rm` removes the container and its anonymous volumes.
This is correct when the container stops by itself, or with `docker stop`.
It is not correct with `docker rm -f`.

This table shows the result with Docker 29, for a container with one anonymous volume:

Start             | End               | Volumes left
------------------|-------------------|-------------
`docker run --rm` | `docker stop`     | 0
`docker run --rm` | `docker rm -f`    | **1**
`docker run --rm` | `docker rm -f -v` | 0
`docker create`   | `docker rm`       | **1**

The second line is the gotcha.
`docker rm -f` follows its own rule, which is to keep the volumes, even when the container has the `--rm` option.

The last line is less known.
`docker create` makes the volume, even if the container never starts.
Scripts often use it to copy a file out of an image:

```bash
id=$(docker create my-image)
docker cp "$id:/app/result.txt" .
docker rm "$id"
```

If the image declares a volume, each run leaves one behind.

## The fix

The `-v` option removes the anonymous volumes with the container:

```bash
docker rm -f -v my-container
```

It is safe for the data that matters, because it does not remove a volume with a name.

In a script, a `trap` runs the cleanup also after an error or a `Ctrl+C`:

```bash
#!/usr/bin/env bash
set -euo pipefail

name="test-db-$$"
trap 'docker rm -f -v "$name" > /dev/null 2>&1 || true' EXIT

docker run -d --name "$name" mongo:9 > /dev/null
# run the tests here
```

For Docker Compose, `docker compose down -v` removes the anonymous volumes.
But it is different from `docker rm -v`: it also removes the **named** volumes of the project.
It is correct for a test environment, and dangerous for a database with real data.

## Find the leak

To know if a script leaves something behind, compare the list of volumes before and after:

```bash
before=$(docker volume ls -q | sort)
./run_tests.sh
comm -13 <(echo "$before") <(docker volume ls -q | sort)
```

`comm -13` prints only the new lines.
An empty result means a clean script.
Other containers can also create volumes in the meantime, so the test is more reliable on a quiet machine.

## Clean the old volumes

This command lists the volumes that no container uses:

```bash
docker volume ls --filter dangling=true
```

Then this one removes the anonymous volumes of the list:

```bash
docker volume prune
```

Since Docker 23, it keeps the named volumes, unless the `--all` option is present.
On an older version, it removes them too.

One verification is useful before this command.
A stopped container still protects its volumes, but a removed one does not.
If a database ran in a container with no named volume, its data is in an anonymous volume, and this command deletes it.

## Key points

- An image can create volumes that the command line does not show.
- `docker rm -f` keeps the anonymous volumes, even for a container with `--rm`.
- In scripts, `docker rm -f -v` is the correct default.
