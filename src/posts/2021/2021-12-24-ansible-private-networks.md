---
title: "Ansible and private networks"
tags: [how-to, ansible, automation, network]
---

[Ansible](https://www.ansible.com/) is an efficient tool to automate an infrastructure.
No need for an agent to be installed on every system, it only needs SSH.
But...
What happens if some part of the infrastructure is not directly accessible from the machine running Ansible?

<!-- more -->

This article will present you a simple solution and hopefully prevent you from spending hours on it!

## Diagram

Here is an example of infrastructure we need to manage by running Ansible scripts only from server **A** (a GitLab runner for example).

![Diagram of the infrastructure with servers A, B, C and D](../images/ansible-private-networks-diagram.png)

## Problem

**A** can reach **B** with SSH but cannot reach **C** or **D** directly (different networks).
So how can Ansible apply changes on **C** and **D** from **A**?

**A** can reach **C** or **D** through **B** with SSH but how to do it easily with Ansible?

## Solution

- If it is not the case, generate SSH keys without a passphrase on **A** (I have not been able to make Ansible work in this case with a passphrase)

```bash
ssh-keygen -t rsa -b 4096 -C "username@my.domain"
```

- If you did generate new keys, copy them on **B** (you'll be prompted to enter your password)

```bash
ssh-copy-id username@servername
```

- Make sure you can login from **A** to **B** without any password or passphrase

```bash
ssh servername
```

- If it doesn't exist, create a file *~/.ssh/config* on **A** with the right permissions (ref. [Using the SSH Config File](https://linuxize.com/post/using-the-ssh-config-file/))

```bash
touch ~/.ssh/config
chmod 600 ~/.ssh/config
```

- Edit the file *~/.ssh/config* on **A**

```txt
Host 192.168.56.*
  ProxyCommand    ssh -W %h:%p username@servername
```

- Make sure you can access server **C** or **D** through SSH from **A**

```bash
ssh 192.168.56.12 -l remoteuser
```

- Specify ansible parameters for **C** and **D** in the Ansible inventory host file on **A**

```ini
[lab]
k8S-node1 ansible_host=192.168.56.11 ansible_user=remoteuser ansible_ssh_pass=*******
k8S-node2 ansible_host=192.168.56.12 ansible_user=remoteuser ansible_ssh_pass=*******
```

- Ping **C** and **D** with Ansible from **A**

```bash
ansible -i inventory all -m ping
```

- Et voilà !
  You should see something like that

![Output of the Ansible ping command](../images/ansible-private-networks-ping.png)

## Lessons learned

- Using ProxyJump SSH option seemed too complicated
- [Ansible ProxyCommand](https://docs.ansible.com/ansible/latest/reference_appendices/faq.html#how-do-i-configure-a-jump-host-to-access-servers-that-i-have-no-direct-access-to) didn't work
- Use -v (-vv, -vvv, -vvvv) on SSH and Ansible commands to have verbose logs!

## Acknowledgments

- The article [Ansible, Bastion Host, ProxyCommand](https://medium.com/@paulskarseth/ansible-bastion-host-proxycommand-e6946c945d30) of Paul Skarseth helped me find the solution :)
