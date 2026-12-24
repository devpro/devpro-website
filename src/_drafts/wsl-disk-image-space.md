---
title: "Get back the disk space that WSL takes from Windows"
tags: [windows, linux, container, how-to]
---
WSL keeps Linux in one disk image file on the Windows drive.
This file grows with each build and each image pull, and it does not shrink when files are deleted in Linux.

<!-- more -->

## The symptom

On a development machine, no Ubuntu terminal opened any more.
Windows gave only an error code, `Wsl/Service/0x8007274c`, which is a timeout.
The memory of the WSL virtual machine was full, and the `C:` drive had 31 GB left out of 952 GB.

The disk image of Ubuntu was 688 GB.
Docker held most of what could be removed:

Docker data | Size   | In use
------------|--------|---------------------
Images      | 165 GB | 5 of 413
Build cache | 121 GB | None of 1,856 entries
Volumes     | 73 GB  | 11 of 1,032

## Step 1: free the space in Linux

`docker system df` gives the size of each kind of data.
These commands remove what nothing uses:

```bash
docker builder prune -a
docker image prune -a
docker volume prune
```

`docker volume prune` removes only the anonymous volumes.
With `-a`, it also removes the named volumes that no container uses, and these can hold the data of a stopped database.

At this point, Linux has free space again, but Windows does not.

## Step 2: tell the disk image which blocks are free

```bash
sudo fstrim -av
```

Ubuntu has a weekly timer for this, `fstrim.timer`, but it never runs under WSL.
Its unit contains `ConditionVirtualization=!container`, and systemd sees WSL as a container.

## Step 3: compact the disk image

This PowerShell command gives the folder of each distribution, which contains the `ext4.vhdx` file:

```powershell
Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss |
  ForEach-Object { $_.GetValue("DistributionName") + ": " + $_.GetValue("BasePath") }
```

WSL must be stopped, which ends everything that runs in it:

```powershell
wsl --shutdown
```

Then `diskpart`, from an administrator prompt, compacts the file:

```text
select vdisk file="<folder>\ext4.vhdx"
attach vdisk readonly
compact vdisk
detach vdisk
exit
```

Only now does Windows get the space back.

## Keep it under control

### Limit the Docker build cache

With its default settings, Docker can let the build cache grow to a large part of the disk.
A limit goes in `/etc/docker/daemon.json`:

```json
{
  "builder": {
    "gc": {
      "enabled": true,
      "defaultMaxUsedSpace": "30GB"
    }
  }
}
```

A restart of Docker applies it, and stops the running containers:

```bash
sudo systemctl restart docker
```

### Limit the memory

The file `%USERPROFILE%\.wslconfig` limits what WSL takes from Windows.
These values are for a machine with 64 GB of memory:

```ini
[wsl2]
memory=42GB
swap=12GB

[experimental]
autoMemoryReclaim=gradual
```

They apply after `wsl --shutdown`.

### Clean up each week

A systemd timer, or a simple cron job, can run these commands as `root`:

```bash
docker image prune -a --filter until=168h -f
docker volume prune -f
fstrim -av
```

The filter keeps the images created in the last seven days.

## What about a sparse disk image?

WSL has an option to make the disk image shrink by itself:

```powershell
wsl --manage Ubuntu --set-sparse true
```

WSL 2.7.13 refused it, because of a risk of data corruption, unless `--allow-unsafe` was added.
A newer version can behave differently, so its message is worth a read.
A manual compaction from time to time is the safer choice.

## What to remember

- Deleted files in Linux do not give space back to Windows.
- The order matters: prune, trim, shut down, compact.
- A limit on the build cache prevents most of the problem.
