# About K1 Portal

K1 Portal was designed around a simple principle: **the owner of a K1 machine should remain in control of that machine.**

Traditional device-management platforms depend on a central server operated by the manufacturer. Machines register with that server, operators create accounts there, and administrative commands pass through infrastructure the manufacturer controls.

K1 Portal deliberately works differently.

## Control Begins With the Machine

Trust begins with physical access.

Someone with authorized access to the locked machine configures it locally and decides how it will be managed remotely: who may administer it, which communication infrastructure it will use, and whether remote management is enabled at all.

When a remote administrator is authorized, the machine stores that administrator's **public key** as trusted. From then on, authority comes from possession of the matching private key—not from a K1 account, password, customer database, or permission granted by K1. That private key is created and stored on the administrator's own device; it is never sent to K1 or to whoever hosts the Portal.

Administrators can only be approved or removed in person, on the machine's own screen. There is no remote way—for the operator, for K1, or for anyone else—to add one.

**K1 has no master key capable of administering deployed machines.**

## The Portal Is a Client, Not a Management Server

K1 Portal is a **static web application**: a set of files your browser downloads when you open the page, like any ordinary website. After that initial load, the Portal sends nothing back to the web server. Everything it does—signing commands, encrypting and decrypting messages—happens in your browser, which communicates only with the Nostr relays you choose.

There is no Portal backend keeping a database of machine ownership, administrator passwords, machine configurations, transaction histories, or permissions.

K1 hosts a convenient copy of the Portal, but operators can also run a local copy on their own computer, host it on their own server, or use an ordinary static hosting service. And because management is based on open protocols and cryptographic identities rather than a K1 account, another compatible client works just as well.

Where the Portal is hosted does not determine who controls the machine. **The keys do.**

## Communication Through Nostr

The Portal and K1 machines communicate using **Nostr**, an open decentralized messaging protocol. Nostr relays carry messages between them, but operators are not tied to any particular relay: a K1-operated relay, a private relay, publicly available relays, or several at once all work. An operator can use K1's Portal without K1's relay, K1's relay without K1's Portal, or neither.

Management messages are encrypted and cryptographically signed, and they are short-lived by design—each one asks relays to discard it minutes after delivery. Relays provide transport; they do not decide who is authorized to control the machine.

The machine also remains locally manageable if Nostr is disabled or every configured relay becomes unavailable.

## Where Your Data Lives

Your machine's records stay on the machine. Configuration, transaction history, and the list of trusted administrators live on the device itself, readable only by its administrators. When the Portal displays them, they travel encrypted through relays and end up only in your browser. Machines process transactions locally and do not report them to K1.

K1 never receives your Nostr private keys, Bitcoin wallet keys or seed phrases, administrator credentials, machine configuration, or transaction records.

If you use a K1-operated relay, it necessarily transports your messages and, like any relay, can observe protocol-level metadata—which public keys are communicating, and when—but it cannot read the encrypted content and holds no key that authorizes administrative actions. Operators who prefer not to use K1 infrastructure at all can host the Portal and choose relays entirely on their own.

## Why We Designed It This Way

K1 machines are built around Bitcoin, where ownership does not depend on permission from an intermediary. We believe the hardware used with Bitcoin should follow the same principle.

Buying a machine should not create a permanent technical dependency on its manufacturer. If K1's website or relay becomes unavailable, an operator changes infrastructure providers, or K1 itself someday ceases to operate, the machine remains under its owner's control.

K1 provides software and services that make managing your machine easier, without needing to become the authority that controls it.

**Your keys. Your machine.**  
**K1 is here when you need us.**
