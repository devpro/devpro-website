---
title: "Cookies ignore ports: two applications on one host share their sessions"
tags: [security, web, kubernetes]
image: ../images/cookies-ignore-ports.png
imageAlt: The browser receives a cookie from app-a on port 3001, and sends it to app-b on port 3002 of the same host.
---
A browser separates two applications on different ports for almost everything, but not for cookies.

<!-- more -->

## The symptom

Two web applications run on the same machine:

- `http://localhost:3001`
- `http://localhost:3002`

A user signs in to the first one, and then to the second one.
Back on the first one, the session is gone.
Each sign-in on one side is a sign-out on the other side.

This is annoying in development.
On a shared server, it is a security problem.

## The cause

Most of the security rules of a browser use the *origin*: the scheme, the host and the port.
Two different ports are two different origins.
They do not share `localStorage`, and a script of one cannot read the pages of the other.

Cookies are older than this rule.
A cookie belongs to a host and a path.
The port is not a part of it.
The specification, [RFC 6265](https://www.rfc-editor.org/rfc/rfc6265#section-8.5), says it clearly: cookies do not provide isolation by port.

## The proof

This small program starts two servers.
Each one prints the cookies that it receives:

```js
import http from 'node:http'

function app(name, port) {
  http.createServer((req, res) => {
    console.log(`${name} received: ${req.headers.cookie ?? '(none)'}`)
    if (req.url === '/login') {
      res.setHeader('Set-Cookie',
        `session=${name}-secret; HttpOnly; SameSite=Lax; Path=/`)
    }
    res.end(name)
  }).listen(port)
}

app('app-a', 3001)
app('app-b', 3002)
```

Open these pages in this order:

1. `http://localhost:3001/login`
2. `http://localhost:3002/login`
3. `http://localhost:3001/`

```text
app-a received: (none)
app-b received: session=app-a-secret
app-a received: session=app-b-secret
```

The second line is the security problem: `app-b` receives the session of `app-a`.
The third line is the lost session: `app-b` replaced the cookie of `app-a`.

A browser also asks for `/favicon.ico`, so some lines can appear two times.

## The options that do not help

**`HttpOnly`** stops the scripts of the page.
The browser still sends the cookie to the other server.

**`SameSite`** compares sites, and a site does not include the port either.
For this option, the two applications are the same site.

**`Secure`** asks for HTTPS.
Two HTTPS ports on one host still share their cookies.

**A different name for each application** solves only half of the problem.

```js
res.setHeader('Set-Cookie', `session_app_a=${value}; HttpOnly; Path=/`)
```

The applications no longer replace the cookie of each other, so the sessions are stable.
This is enough for development.
But the browser still sends both cookies to both servers.

## Where the risk is real

The risk exists when one host serves applications that do not trust each other:

- **Kubernetes `NodePort` services.**
  All the services of a cluster use the address of a node, with a different port.
- **A shared development server**, with one port for each developer or each branch.
- **A platform that runs the code of its users**, and publishes it on a port.

In these cases, the owner of one application needs only one thing: a user who opens a link to it.
The browser then brings the sessions of all the other applications of the host.

## The solution: one host name for each application

Cookies separate hosts, so each application needs its own name:

```txt
https://app-a.example.com
https://app-b.example.com
```

In Kubernetes, this is the role of an Ingress:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: app-a
spec:
  rules:
    - host: app-a.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: app-a
                port:
                  number: 80
```

One detail can cancel this protection: the `Domain` attribute.
A cookie with `Domain=example.com` goes to all the subdomains.
Without this attribute, the cookie goes only to the host that created it.

The `__Host-` prefix makes this rule strict:

```txt
Set-Cookie: __Host-session=...; Secure; HttpOnly; Path=/; SameSite=Lax
```

The browser refuses such a cookie if it has a `Domain` attribute, or if it does not come from HTTPS.

On a development machine, the names under `localhost`, such as `app-a.localhost`, are a simple solution.
The common browsers send them to the local machine with no configuration.

## Key points

- An origin includes the port, but a cookie does not.
- A different cookie name prevents lost sessions, not the leak.
- Applications that do not trust each other need different host names.
