---
title: "The Docker socket in a CI job is root access to the host"
tags: [container, security, automation]
image: ../images/docker-socket-ci.png
imageAlt: A CI job sends a command to the Docker daemon through docker.sock, and the daemon, which runs as root, mounts the disk of the host.
---
Many CI jobs receive the Docker socket of the host to build images.
With it, any step of the job can take control of the machine.

<!-- more -->

## A common shortcut

A job in a container needs to build an image, so the socket is mounted:

```bash
docker run -v /var/run/docker.sock:/var/run/docker.sock <ci-image> <command>
```

It works well, and it is fast, because the job uses the image cache of the host.

The problem is that the Docker daemon runs as `root`, and it does what the socket asks.
From inside the job, one command mounts the full disk of the host:

```bash
docker run --rm --privileged -v /:/host alpine ls /host
```

The protections of the job container do not help.
Dropped capabilities and `no-new-privileges` apply to the job, and not to the new container that the daemon starts.

The code that can do this is not only the pipeline.
It is also each action, each npm install script and each build tool that the job runs.

## The options

Option                    | Good                                      | Bad
--------------------------|-------------------------------------------|------------------------------------------------------------------
Filter the socket (proxy) | Fast, keeps the cache                     | The Docker API has many ways out, so the filter is never complete
`docker:dind`             | Each job has its own ports and containers | Needs `--privileged`, so the risk only moves
`docker:dind-rootless`    | A real boundary, the user namespace       | Slower, with limits
Another runtime           | Strong isolation (Sysbox, gVisor, Kata)   | Must be installed on each host, and Sysbox does not support WSL2

For jobs that build, scan and push images, `docker:dind-rootless` is a good balance.

## Run a rootless daemon without privileges

The image is often started with `--privileged`, but this is not necessary.
It needs two devices and fewer default restrictions:

```bash
docker network create ci-job

docker run -d --name ci-docker --network ci-job \
  --device /dev/fuse \
  --device /dev/net/tun \
  --security-opt seccomp=unconfined \
  --security-opt apparmor=unconfined \
  --security-opt systempaths=unconfined \
  -v ci-docker-socket:/run/user \
  docker:dind-rootless \
  dockerd --host=unix:///run/user/1000/docker.sock
```

The volume is on `/run/user`, and not on `/run/user/1000`.
Docker creates a missing folder as `root`, and the rootless daemon then stops because it cannot write in it.

This command shows if the daemon is ready, which takes a few seconds at most:

```bash
docker exec -e DOCKER_HOST=unix:///run/user/1000/docker.sock ci-docker docker info
```

The job then shares the network and the socket of this daemon:

```bash
docker run --rm \
  --network container:ci-docker \
  -v ci-docker-socket:/run/user \
  -e DOCKER_HOST=unix:///run/user/1000/docker.sock \
  <ci-image> <command>
```

As the network is shared, a container published on port 8080 answers on `localhost:8080` in the job, as on a virtual machine.
Two jobs can use the same port at the same time.

In this setup, `docker run --privileged -v /:/host` shows the files of the daemon container, and not the files of the host.

## The cost

**Speed.**
The build of one image took 13 to 17 seconds with the socket of the host, and 30 seconds in a new rootless daemon.
The daemon starts empty, so it pulls each image again, and its network goes through a process in user space.

**No local Kubernetes cluster.**
k3d and kind do not start in it, because the rootless daemon has no control of cgroups there.

**Ubuntu 23.10 and later.**
The kernel can refuse user namespaces to programs without an AppArmor profile, and the daemon does not start.
This setting allows them until the next restart:

```bash
sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0
```

It applies to the full machine, so it is a decision to make with care.

**Not a perfect wall.**
The daemon container runs without seccomp and AppArmor, so the protection is the user namespace of the kernel.
For hostile code, a virtual machine for each job is still the reference.

## A practical rule

1. A job that does not need Docker does not get a socket.
2. A job that builds, scans or pushes images gets a rootless daemon of its own.
3. A job that needs a Kubernetes cluster keeps the socket, only with trusted code, or runs in a virtual machine.

## What to remember

- Access to the Docker socket is the same as `root` on the host.
- `docker:dind` with `--privileged` does not remove the risk.
- `docker:dind-rootless` works without `--privileged`, for about twice the build time.
