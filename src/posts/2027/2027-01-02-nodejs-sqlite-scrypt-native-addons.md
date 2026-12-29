---
title: "Remove two native addons from a Node.js application"
tags: [nodejs, database, security]
image: ../images/nodejs-sqlite-scrypt-native-addons.png
imageAlt: node:sqlite replaces better-sqlite3, and scrypt from node:crypto replaces bcrypt, with one trap for each.
---
Node.js 24 includes SQLite and a strong password hash, so an application can remove `better-sqlite3` and `bcrypt`, if it avoids some traps.

<!-- more -->

## Why remove a native addon

`better-sqlite3` and `bcrypt` are good packages.
But they contain compiled code, and this has a cost:

- The installation downloads a binary file, or compiles it with Python and a C++ compiler.
- The binary depends on the operating system, the processor, the C library and the version of Node.js.
- Some companies block binaries that are not signed, so the application does not start on their machines.
- An image for ARM and an image for x64 need two different installations.

An application with no native addon installs in the same way everywhere.

## SQLite: `node:sqlite`

The API is close to the one of `better-sqlite3`:

```js
import { DatabaseSync } from 'node:sqlite'

const db = new DatabaseSync('app.db')
db.exec('CREATE TABLE IF NOT EXISTS logo (id INTEGER PRIMARY KEY, data BLOB)')

const insert = db.prepare('INSERT INTO logo (data) VALUES (?)')
insert.run(Buffer.from('PNG'))
```

Most queries need no change.
Two differences are important.

### Trap 1: a BLOB is no longer a Buffer

`better-sqlite3` returns a `Buffer`.
`node:sqlite` returns a `Uint8Array`.
The two look similar, and the code often continues to work, but not always:

```js
const { data } = db.prepare('SELECT data FROM logo').get()

console.log(Buffer.isBuffer(data))
console.log(data.toString())
console.log(JSON.stringify(data))
```

```text
false
80,78,71
{"0":80,"1":78,"2":71}
```

`toString()` gives a list of numbers, not the text.
There is no exception, only wrong data.
A web framework can also treat the two types in a different way, so a route that sends an image needs a test.

The solution is a conversion where the data is read.
This form does not copy the content:

```js
const buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength)
```

### Trap 2: there is no transaction helper

`better-sqlite3` has `db.transaction()`.
`node:sqlite` does not, but a few lines replace it:

```js
function transaction(db, work) {
  db.exec('BEGIN')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
```

The `work` function must be synchronous.
With an `async` function, the `COMMIT` runs before the end of the work.

The `pragma()` helper does not exist either.
`db.exec('PRAGMA journal_mode = WAL')` does the same work.

## Passwords: `scrypt`

`scrypt` is in the `node:crypto` module.
It is made for passwords: it is slow, and it uses a lot of memory, which makes an attack expensive.

```js
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const cost = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await derive(password, salt, 64, cost)
  return ['scrypt', cost.N, cost.r, cost.p,
    salt.toString('base64'), key.toString('base64')].join('$')
}

export async function verifyPassword(password, stored) {
  const [scheme, N, r, p, salt, key] = stored.split('$')
  if (scheme !== 'scrypt') return false

  const expected = Buffer.from(key, 'base64')
  const actual = await derive(password, Buffer.from(salt, 'base64'), expected.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: cost.maxmem })
  return timingSafeEqual(actual, expected)
}
```

The result contains the parameters.
It is then possible to increase the cost later, and to verify the old passwords with their old parameters.

### Trap 3: the memory limit

Without the `maxmem` option, this cost gives an error:

```text
ERR_CRYPTO_INVALID_SCRYPT_PARAMS
Invalid scrypt params: memory limit exceeded
```

`scrypt` needs about `128 * N * r` bytes, which is 32 MB here.
The default limit of Node.js is also 32 MB, and this is not quite enough.
A lower cost removes the error, but it also makes the hash weaker.
The correct solution is a higher `maxmem`.

This memory is used for each sign-in in progress.
A small container must have enough memory for several sign-ins at the same time.

### Trap 4: the existing passwords

A hash cannot be converted.
Nobody can create the `scrypt` hash of a password from its `bcrypt` hash.
There are two solutions:

- **Change at the next sign-in.**
  Keep a `bcrypt` library for some time, only to verify the old hashes.
  After a correct sign-in, save a new `scrypt` hash.
  The `bcryptjs` package is written in JavaScript, so it is not a native addon.
- **Ask for a new password.**
  This is simpler, and acceptable for an application with few users.

There is also a good surprise.
`bcrypt` reads only the first 72 bytes of a password, and `scrypt` does not have this limit.

## Is it the right choice?

`node:sqlite` is younger than `better-sqlite3`, and has fewer functions.
Before a migration, read its stability level in the documentation of the Node.js version in use.

For an application with simple queries, the change is small, and the installation becomes much simpler.

## Key points

- Fewer native addons means fewer problems during the installation.
- A `Uint8Array` is not a `Buffer`, and the difference gives wrong data, not an error.
- Save the parameters of a password hash with the hash.

References:

- [Node.js documentation: SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)
- [Node.js documentation: scrypt](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback)
- [OWASP: Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
